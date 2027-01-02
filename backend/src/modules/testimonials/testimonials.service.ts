import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { type ListOrder, Prisma } from '@prisma/client';

import type { PaginationQueryDTO } from '../../common/dto/pagination-query.dto';
import type { PaginatedResponse } from '../../common/responses/paginated-api.response';
import { movedIds, placeInOrder, savePositions } from '../../core/database/manual-order';
import { PrismaService } from '../../core/database/prisma.service';
import { BlogWebhook } from '../blog/webhooks/blog-webhook.service';
import {
  ARCHIVED,
  DRAFT,
  publicationChange,
  publishedNow,
  siteChange,
  type Publication,
} from '../publishing/publication';
import type { CreateTestimonialDTO } from './dto/create-testimonial.dto';
import type { FilterTestimonialsDTO } from './dto/filter-testimonials.dto';
import type { SaveTestimonialDTO } from './dto/save-testimonial.dto';
import type {
  PublicTestimonial,
  TestimonialJson,
  TestimonialSettings,
  TestimonialWebhookType,
  WebhookTestimonial,
} from './types/testimonials.types';

// A webhook names the organization by its slug.
const WITH_ORGANIZATION = {
  organization: { select: { slug: true } },
} satisfies Prisma.TestimonialInclude;

type StoredTestimonial = Prisma.TestimonialGetPayload<{ include: typeof WITH_ORGANIZATION }>;
type TestimonialRow = Omit<StoredTestimonial, 'organization'>;

type OrderBy = Prisma.TestimonialOrderByWithRelationInput[];

const NEWEST_CHANGED: OrderBy = [{ updatedAt: 'desc' }, { id: 'desc' }];
const NEWEST_PUBLISHED: OrderBy = [{ publishedAt: 'desc' }, { id: 'desc' }];
const BY_HAND: OrderBy = [{ position: 'asc' }, { id: 'asc' }];

@Injectable()
export class TestimonialsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly webhooks: BlogWebhook,
  ) {}

  async getAllTestimonials(
    organizationId: string,
    query: FilterTestimonialsDTO,
  ): Promise<PaginatedResponse<TestimonialJson>> {
    const contains = { contains: query.search, mode: 'insensitive' } as const;
    const order = await readOrder(this.prisma, organizationId);
    const { rows, meta } = await this.readPage(
      {
        organizationId,
        status: query.status ?? { not: 'archived' },
        ...(query.search ? { OR: [{ quote: contains }, { name: contains }] } : {}),
      },
      order === 'manual' ? BY_HAND : NEWEST_CHANGED,
      query,
    );
    return { data: rows.map(toJson), meta };
  }

  async getPublishedTestimonials(
    organizationId: string,
    query: PaginationQueryDTO,
  ): Promise<PaginatedResponse<PublicTestimonial>> {
    const order = await readOrder(this.prisma, organizationId);
    const { rows, meta } = await this.readPage(
      { organizationId, status: 'published' },
      order === 'manual' ? BY_HAND : NEWEST_PUBLISHED,
      query,
    );
    return { data: rows.map(toPublic), meta };
  }

  async getTestimonialSettings(organizationId: string): Promise<TestimonialSettings> {
    return { order: await readOrder(this.prisma, organizationId) };
  }

  // Turning on manual order changes nothing on the site: dragging starts from the
  // order it shows now. Turning it off can, so the site hears about what moved.
  async saveTestimonialSettings(
    organizationId: string,
    { order }: TestimonialSettings,
  ): Promise<TestimonialSettings> {
    const moved = await this.prisma.$transaction(async (tx) => {
      if ((await readOrder(tx, organizationId)) === order) return [];
      await tx.organization.update({
        where: { id: organizationId },
        data: { testimonialOrder: order },
      });

      if (order === 'manual') {
        const rows = await tx.testimonial.findMany({
          where: { organizationId },
          select: { id: true },
          orderBy: [{ publishedAt: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }],
        });
        await savePositions(tx, 'testimonials', rows.map(({ id }) => id));
        return [];
      }

      const where = { organizationId, status: 'published' } as const;
      const before = await tx.testimonial.findMany({
        where,
        include: WITH_ORGANIZATION,
        orderBy: BY_HAND,
      });
      const after = await tx.testimonial.findMany({
        where,
        select: { id: true },
        orderBy: NEWEST_PUBLISHED,
      });
      return movedRows(before, after.map(({ id }) => id));
    });

    for (const row of moved) this.announce('testimonial.updated', row);
    return { order };
  }

  async reorderTestimonials(organizationId: string, ids: string[]): Promise<void> {
    const moved = await this.prisma.$transaction(async (tx) => {
      if ((await readOrder(tx, organizationId)) !== 'manual') {
        throw new ConflictException(
          'Testimonials are listed newest first. Switch to manual order before you reorder them.',
        );
      }
      const before = await tx.testimonial.findMany({
        where: { organizationId },
        include: WITH_ORGANIZATION,
        orderBy: BY_HAND,
      });
      const after = placeInOrder(before.map(({ id }) => id), ids);
      await savePositions(tx, 'testimonials', after);
      return movedRows(before, after);
    });
    for (const row of moved) this.announce('testimonial.updated', row);
  }

  async createTestimonial(
    organizationId: string,
    body: CreateTestimonialDTO,
  ): Promise<TestimonialJson> {
    const { isPublished = false, ...fields } = body;
    const last = await this.prisma.testimonial.aggregate({
      where: { organizationId },
      _max: { position: true },
    });
    const row = await this.prisma.testimonial.create({
      data: {
        organizationId,
        ...fields,
        ...(isPublished ? publishedNow() : DRAFT),
        position: (last._max.position ?? -1) + 1,
      },
      include: WITH_ORGANIZATION,
    });
    if (isPublished) this.announce('testimonial.published', row);
    return toJson(row);
  }

  // The words and the state move in one write, so the site hears about it once.
  async saveTestimonial(
    organizationId: string,
    id: string,
    body: SaveTestimonialDTO,
  ): Promise<TestimonialJson> {
    const row = await this.findTestimonial(organizationId, id);
    const { isPublished, ...fields } = body;
    const state =
      isPublished === undefined ? null : publicationChange(row, isPublished, 'Testimonial');
    return this.write(row, { ...fields, ...state });
  }

  async publishTestimonial(organizationId: string, id: string): Promise<TestimonialJson> {
    const row = await this.findTestimonial(organizationId, id);
    return this.move(row, publicationChange(row, true, 'Testimonial'));
  }

  async unpublishTestimonial(organizationId: string, id: string): Promise<TestimonialJson> {
    const row = await this.findTestimonial(organizationId, id);
    return this.move(row, publicationChange(row, false, 'Testimonial'));
  }

  async archiveTestimonial(organizationId: string, id: string): Promise<TestimonialJson> {
    const row = await this.findTestimonial(organizationId, id);
    return this.move(row, row.status === 'archived' ? null : ARCHIVED);
  }

  // Back to a draft, even when it was published before, so a person decides again.
  async restoreTestimonial(organizationId: string, id: string): Promise<TestimonialJson> {
    const row = await this.findTestimonial(organizationId, id);
    return this.move(row, row.status === 'archived' ? DRAFT : null);
  }

  // The site hears about a published one as an unpublish, the same as for a post.
  async deleteTestimonial(organizationId: string, id: string): Promise<void> {
    const row = await this.findTestimonial(organizationId, id);
    await this.prisma.testimonial.delete({ where: { id: row.id } });
    if (row.status === 'published') {
      this.announce('testimonial.unpublished', { ...row, ...DRAFT });
    }
  }

  private async readPage(
    where: Prisma.TestimonialWhereInput,
    orderBy: OrderBy,
    { page, limit }: PaginationQueryDTO,
  ) {
    const [total, rows] = await Promise.all([
      this.prisma.testimonial.count({ where }),
      this.prisma.testimonial.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
      }),
    ]);
    const lastPage = Math.max(Math.ceil(total / limit), 1);
    return { rows, meta: { total, page, limit, lastPage } };
  }

  private async findTestimonial(
    organizationId: string,
    id: string,
  ): Promise<StoredTestimonial> {
    const row = await this.prisma.testimonial.findFirst({
      where: { id, organizationId },
      include: WITH_ORGANIZATION,
    });
    if (!row) throw new NotFoundException('Testimonial not found');
    return row;
  }

  // Asking for the state it is already in changes nothing and tells no site.
  private async move(
    row: StoredTestimonial,
    state: Publication | null,
  ): Promise<TestimonialJson> {
    return state ? this.write(row, state) : toJson(row);
  }

  private async write(
    before: StoredTestimonial,
    data: Prisma.TestimonialUpdateInput,
  ): Promise<TestimonialJson> {
    const after = await this.prisma.testimonial.update({
      where: { id: before.id },
      data,
      include: WITH_ORGANIZATION,
    });
    const change = siteChange(before, after, readsDifferently(before, after));
    if (change) this.announce(`testimonial.${change}`, after);
    return toJson(after);
  }

  private announce(type: TestimonialWebhookType, row: StoredTestimonial): void {
    this.webhooks.emit(row.organizationId, {
      type,
      organizationSlug: row.organization.slug,
      testimonial: toWebhook(row),
    });
  }
}

async function readOrder(
  db: Prisma.TransactionClient,
  organizationId: string,
): Promise<ListOrder> {
  const organization = await db.organization.findUniqueOrThrow({
    where: { id: organizationId },
    select: { testimonialOrder: true },
  });
  return organization.testimonialOrder;
}

// The published ones that changed places on the site. A draft never counts.
function movedRows(
  before: readonly StoredTestimonial[],
  after: readonly string[],
): StoredTestimonial[] {
  const live = before.filter((row) => row.status === 'published').map(({ id }) => id);
  const moved = movedIds(live, after.filter((id) => live.includes(id)));
  return before.filter((row) => moved.includes(row.id));
}

function readsDifferently(before: TestimonialRow, after: TestimonialRow): boolean {
  return (['quote', 'name', 'affiliation', 'sourceUrl'] as const).some(
    (field) => before[field] !== after[field],
  );
}

function toPublic(row: TestimonialRow): PublicTestimonial {
  if (!row.publishedAt) throw new Error('A published testimonial has no date');
  return {
    id: row.id,
    quote: row.quote,
    name: row.name,
    affiliation: row.affiliation,
    sourceUrl: row.sourceUrl,
    publishedAt: row.publishedAt.toISOString(),
  };
}

function toWebhook(row: TestimonialRow): WebhookTestimonial {
  return {
    id: row.id,
    status: row.status,
    quote: row.quote,
    name: row.name,
    affiliation: row.affiliation,
    sourceUrl: row.sourceUrl,
    publishedAt: row.publishedAt?.toISOString() ?? null,
  };
}

function toJson(row: TestimonialRow): TestimonialJson {
  return { ...toWebhook(row), updatedAt: row.updatedAt.toISOString() };
}
