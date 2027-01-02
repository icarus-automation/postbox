import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { FieldType, ListOrder, type Prisma } from '@prisma/client';

import type { PaginationQueryDTO } from '../../../common/dto/pagination-query.dto';
import type { PaginatedResponse } from '../../../common/responses/paginated-api.response';
import { movedIds, placeInOrder, savePositions } from '../../../core/database/manual-order';
import { PrismaService } from '../../../core/database/prisma.service';
import { MediaService, type SizedMedia } from '../../blog/media/media.service';
import { BlogWebhook } from '../../blog/webhooks/blog-webhook.service';
import {
  ARCHIVED,
  DRAFT,
  publicationChange,
  publishedNow,
  siteChange,
  type Publication,
} from '../../publishing/publication';
import { COLLECTION_SELECT, lockCollection, type StoredCollection } from '../collection-store';
import type {
  EntryJson,
  EntryWebhookEvent,
  PublicEntry,
  PublicEntryImage,
  WebhookEntry,
} from '../types/collections.types';
import type { CreateEntryDTO } from './dto/create-entry.dto';
import type { FilterEntriesDTO } from './dto/filter-entries.dto';
import type { UpdateEntryDTO } from './dto/update-entry.dto';
import {
  imageIds,
  newChanges,
  parseEntryValues,
  readValues,
  toValueRow,
  WITH_VALUES,
  type StoredEntry,
} from './entry-values';

// The app and the website list entries alike. A newest-first list puts the drafts,
// which have no publish time, above the published ones.
const ORDER_BY = {
  newest: [{ publishedAt: { sort: 'desc', nulls: 'first' } }, { id: 'desc' }],
  manual: [{ position: 'asc' }, { id: 'asc' }],
} satisfies Record<ListOrder, Prisma.CollectionEntryOrderByWithRelationInput[]>;

@Injectable()
export class EntriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaService,
    private readonly webhooks: BlogWebhook,
  ) {}

  async getAllEntries(
    organizationId: string,
    collectionId: string,
    query: FilterEntriesDTO,
  ): Promise<PaginatedResponse<EntryJson>> {
    const collection = await this.findCollection({ id: collectionId, organizationId });
    const { rows, meta } = await this.readPage(
      collection,
      {
        status: query.status ?? { not: 'archived' },
        ...(query.search && { id: { in: await this.findByTitle(collection, query.search) } }),
      },
      query,
    );
    const images = await this.readImages(collection, rows);
    return { data: rows.map((row) => toJson(collection, row, images)), meta };
  }

  async getPublishedEntries(
    organizationId: string,
    collectionKey: string,
    query: PaginationQueryDTO,
  ): Promise<PaginatedResponse<PublicEntry>> {
    const collection = await this.findCollection({ key: collectionKey, organizationId });
    const { rows, meta } = await this.readPage(collection, { status: 'published' }, query);
    const images = await this.readImages(collection, rows);
    return { data: rows.map((row) => toPublic(collection, row, images)), meta };
  }

  async createEntry(
    organizationId: string,
    collectionId: string,
    { values, isPublished = false }: CreateEntryDTO,
  ): Promise<EntryJson> {
    const { collection, row } = await this.prisma.$transaction(async (tx) => {
      const collection = await lockCollection(tx, organizationId, collectionId);
      const { set } = await parseEntryValues(tx, this.media, collection, null, values);
      const last = await tx.collectionEntry.aggregate({
        where: { collectionId },
        _max: { position: true },
      });
      const row = await tx.collectionEntry.create({
        data: {
          organizationId,
          collectionId,
          ...(isPublished ? publishedNow() : DRAFT),
          position: (last._max.position ?? -1) + 1,
          values: { create: set.map(toValueRow) },
        },
        include: WITH_VALUES,
      });
      return { collection, row };
    });

    const images = await this.readImages(collection, [row]);
    if (isPublished) this.announce('entry.published', collection, row, images);
    return toJson(collection, row, images);
  }

  // The values and the state move in one write, so the site hears about it once.
  updateEntry(
    organizationId: string,
    collectionId: string,
    id: string,
    { values = {}, isPublished }: UpdateEntryDTO,
  ): Promise<EntryJson> {
    return this.change(organizationId, collectionId, id, async (tx, collection, row) => {
      const { set, clear } = newChanges(
        row,
        await parseEntryValues(tx, this.media, collection, id, values),
      );
      const state =
        isPublished === undefined ? null : publicationChange(row, isPublished, 'Entry');
      if (!state && set.length === 0 && clear.length === 0) return null;
      return {
        ...state,
        values: {
          upsert: set.map(toValueRow).map(({ fieldId, ...held }) => ({
            where: { entryId_fieldId: { entryId: id, fieldId } },
            create: { fieldId, ...held },
            update: held,
          })),
          deleteMany: { fieldId: { in: clear.map((field) => field.id) } },
        },
      };
    });
  }

  publishEntry(organizationId: string, collectionId: string, id: string): Promise<EntryJson> {
    return this.move(organizationId, collectionId, id, (row) =>
      publicationChange(row, true, 'Entry'),
    );
  }

  unpublishEntry(organizationId: string, collectionId: string, id: string): Promise<EntryJson> {
    return this.move(organizationId, collectionId, id, (row) =>
      publicationChange(row, false, 'Entry'),
    );
  }

  archiveEntry(organizationId: string, collectionId: string, id: string): Promise<EntryJson> {
    return this.move(organizationId, collectionId, id, (row) =>
      row.status === 'archived' ? null : ARCHIVED,
    );
  }

  // Back to a draft, even when it was published before, so a person decides again.
  restoreEntry(organizationId: string, collectionId: string, id: string): Promise<EntryJson> {
    return this.move(organizationId, collectionId, id, (row) =>
      row.status === 'archived' ? DRAFT : null,
    );
  }

  // The site hears about a published one as an unpublish, the same as for a post.
  async deleteEntry(organizationId: string, collectionId: string, id: string): Promise<void> {
    const { collection, row } = await this.prisma.$transaction(async (tx) => {
      const collection = await lockCollection(tx, organizationId, collectionId);
      const row = await findEntry(tx, collection, id);
      await tx.collectionEntry.delete({ where: { id } });
      return { collection, row };
    });
    if (row.status === 'published') {
      const images = await this.readImages(collection, [row]);
      this.announce('entry.unpublished', collection, { ...row, ...DRAFT }, images);
    }
  }

  async reorderEntries(
    organizationId: string,
    collectionId: string,
    ids: string[],
  ): Promise<void> {
    const { collection, moved } = await this.prisma.$transaction(async (tx) => {
      const collection = await lockCollection(tx, organizationId, collectionId);
      if (collection.order !== ListOrder.manual) {
        throw new ConflictException(
          'This collection lists its newest entries first, so they have no order to change',
        );
      }
      const rows = await tx.collectionEntry.findMany({
        where: { collectionId },
        select: { id: true, status: true },
        orderBy: ORDER_BY.manual,
      });
      const before = rows.map((row) => row.id);
      const after = placeInOrder(before, ids);
      await savePositions(tx, 'collection_entries', after);

      // The site only sees published entries, so moving one past a draft is no change.
      const live = new Set(
        rows.filter((row) => row.status === 'published').map((row) => row.id),
      );
      const moved = await tx.collectionEntry.findMany({
        where: {
          id: {
            in: movedIds(
              before.filter((id) => live.has(id)),
              after.filter((id) => live.has(id)),
            ),
          },
        },
        include: WITH_VALUES,
      });
      return { collection, moved };
    });
    await this.announceUpdated(collection, moved);
  }

  /** Tells the site that these published entries changed. */
  async announceUpdated(
    collection: StoredCollection,
    rows: readonly StoredEntry[],
  ): Promise<void> {
    const images = await this.readImages(collection, rows);
    for (const row of rows) this.announce('entry.updated', collection, row, images);
  }

  private move(
    organizationId: string,
    collectionId: string,
    id: string,
    next: (row: StoredEntry) => Publication | null,
  ): Promise<EntryJson> {
    return this.change(organizationId, collectionId, id, (_tx, _collection, row) =>
      Promise.resolve(next(row)),
    );
  }

  // `plan` says what to write, or null when the entry is that way already. Then nothing
  // is written and no site is told.
  private async change(
    organizationId: string,
    collectionId: string,
    id: string,
    plan: (
      tx: Prisma.TransactionClient,
      collection: StoredCollection,
      row: StoredEntry,
    ) => Promise<Prisma.CollectionEntryUpdateInput | null>,
  ): Promise<EntryJson> {
    const { collection, before, after } = await this.prisma.$transaction(async (tx) => {
      const collection = await lockCollection(tx, organizationId, collectionId);
      const before = await findEntry(tx, collection, id);
      const data = await plan(tx, collection, before);
      if (!data) return { collection, before, after: before };
      const after = await tx.collectionEntry.update({
        where: { id },
        // A change of values alone touches other rows, so the time is set here.
        data: { ...data, updatedAt: new Date() },
        include: WITH_VALUES,
      });
      return { collection, before, after };
    });

    const images = await this.readImages(collection, [after]);
    const change = siteChange(before, after, after !== before);
    if (change) this.announce(`entry.${change}`, collection, after, images);
    return toJson(collection, after, images);
  }

  private async findCollection(
    where: Prisma.CollectionWhereInput,
  ): Promise<StoredCollection> {
    const collection = await this.prisma.collection.findFirst({
      where,
      select: COLLECTION_SELECT,
    });
    if (!collection) throw new NotFoundException('Collection not found');
    return collection;
  }

  // The first text field names an entry. Without one there is no title to search.
  private async findByTitle(
    collection: StoredCollection,
    search: string,
  ): Promise<string[]> {
    const title = collection.fields.find((field) => field.type === FieldType.text);
    if (!title) return [];
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT "entry_id" AS "id" FROM "collection_entry_values"
      WHERE "field_id" = ${title.id}
        AND strpos(lower("value" #>> '{}'), lower(${search})) > 0
    `;
    return rows.map(({ id }) => id);
  }

  private async readPage(
    collection: StoredCollection,
    filter: Prisma.CollectionEntryWhereInput,
    { page, limit }: PaginationQueryDTO,
  ) {
    const where = { collectionId: collection.id, ...filter };
    const [total, rows] = await Promise.all([
      this.prisma.collectionEntry.count({ where }),
      this.prisma.collectionEntry.findMany({
        where,
        include: WITH_VALUES,
        orderBy: ORDER_BY[collection.order],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    const lastPage = Math.max(Math.ceil(total / limit), 1);
    return { rows, meta: { total, page, limit, lastPage } };
  }

  private readImages(
    collection: StoredCollection,
    rows: readonly StoredEntry[],
  ): Promise<Map<string, SizedMedia>> {
    return this.media.findMedia(collection.organizationId, imageIds(collection, rows));
  }

  private announce(
    type: EntryWebhookEvent['type'],
    collection: StoredCollection,
    row: StoredEntry,
    images: ReadonlyMap<string, SizedMedia>,
  ): void {
    this.webhooks.emit(collection.organizationId, {
      type,
      organizationSlug: collection.organization.slug,
      collection: { key: collection.key, name: collection.name },
      entry: toWebhook(collection, row, images),
    });
  }
}

async function findEntry(
  tx: Prisma.TransactionClient,
  collection: StoredCollection,
  id: string,
): Promise<StoredEntry> {
  const row = await tx.collectionEntry.findFirst({
    where: { id, collectionId: collection.id },
    include: WITH_VALUES,
  });
  if (!row) throw new NotFoundException('Entry not found');
  return row;
}

function toPublicImage({ url, alt, width, height }: SizedMedia): PublicEntryImage {
  return { url, alt, width, height };
}

function toWebhook(
  collection: StoredCollection,
  row: StoredEntry,
  images: ReadonlyMap<string, SizedMedia>,
): WebhookEntry {
  return {
    id: row.id,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
    values: readValues(collection, row, images, toPublicImage),
  };
}

function toPublic(
  collection: StoredCollection,
  row: StoredEntry,
  images: ReadonlyMap<string, SizedMedia>,
): PublicEntry {
  if (!row.publishedAt) throw new Error('A published entry has no date');
  return {
    ...toWebhook(collection, row, images),
    publishedAt: row.publishedAt.toISOString(),
  };
}

function toJson(
  collection: StoredCollection,
  row: StoredEntry,
  images: ReadonlyMap<string, SizedMedia>,
): EntryJson {
  return {
    id: row.id,
    status: row.status,
    publishedAt: row.publishedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
    values: readValues(collection, row, images, (image) => image),
  };
}
