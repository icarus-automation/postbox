import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { placeInOrder, savePositions } from '../../../core/database/manual-order';
import {
  isUniqueConstraintViolation,
  type UniqueConstraint,
} from '../../../core/database/prisma-errors';
import { PrismaService } from '../../../core/database/prisma.service';
import { newField, refuseStrayOptions } from '../../fields/field-definitions';
import type { FieldValue } from '../../fields/types/fields.types';
import {
  COLLECTION_FIELD_SELECT,
  lockCollection,
  toFieldJson,
  type StoredCollection,
  type StoredField,
} from '../collection-store';
import { EntriesService } from '../entries/entries.service';
import { uniqueKey, WITH_VALUES } from '../entries/entry-values';
import type { CollectionField } from '../types/collections.types';
import type { CreateCollectionFieldDTO } from './dto/create-collection-field.dto';
import type { UpdateCollectionFieldDTO } from './dto/update-collection-field.dto';

const FIELD_KEY_CONSTRAINT: UniqueConstraint = {
  index: 'field_definitions_collection_id_key_key',
  fields: ['collection_id', 'key'],
};

@Injectable()
export class CollectionFieldsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entries: EntriesService,
  ) {}

  async createCollectionField(
    organizationId: string,
    collectionId: string,
    body: CreateCollectionFieldDTO,
  ): Promise<CollectionField> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const collection = await lockCollection(tx, organizationId, collectionId);
        if (body.isRequired && collection._count.entries > 0) {
          throw new ConflictException(
            'This collection already has entries, and none of them has a value for a new field. Add it as optional, fill it in on every entry, then make it required.',
          );
        }
        const field = await tx.fieldDefinition.create({
          data: {
            ...(await newField(tx, { organizationId, collectionId }, body)),
            isUnique: body.isUnique ?? false,
          },
          select: COLLECTION_FIELD_SELECT,
        });
        return toFieldJson(field);
      });
    } catch (error) {
      if (isUniqueConstraintViolation(error, FIELD_KEY_CONSTRAINT)) {
        throw new ConflictException('Another field already uses this key');
      }
      throw error;
    }
  }

  // Removing an option leaves it on the entries that hold it, as it does for leads.
  async updateCollectionField(
    organizationId: string,
    collectionId: string,
    id: string,
    { label, options, isRequired, isUnique }: UpdateCollectionFieldDTO,
  ): Promise<CollectionField> {
    return this.prisma.$transaction(async (tx) => {
      const collection = await lockCollection(tx, organizationId, collectionId);
      const field = findField(collection, id);
      refuseStrayOptions(field.type, options);
      if (isRequired && !field.isRequired) await refuseEmptyValues(tx, collectionId, field);
      if (isUnique !== undefined && isUnique !== field.isUnique) {
        await saveUniqueKeys(tx, { ...field, isUnique });
      }
      const updated = await tx.fieldDefinition.update({
        where: { id },
        data: { label, options, isRequired, isUnique },
        select: COLLECTION_FIELD_SELECT,
      });
      return toFieldJson(updated);
    });
  }

  async reorderCollectionFields(
    organizationId: string,
    collectionId: string,
    ids: string[],
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { fields } = await lockCollection(tx, organizationId, collectionId);
      const after = placeInOrder(fields.map((field) => field.id), ids);
      await savePositions(tx, 'field_definitions', after);
    });
  }

  // Takes the field's values off every entry. A published entry that held one reads
  // differently from then on, so the site hears about it.
  async deleteCollectionField(
    organizationId: string,
    collectionId: string,
    id: string,
  ): Promise<void> {
    const { collection, changed } = await this.prisma.$transaction(async (tx) => {
      const collection = await lockCollection(tx, organizationId, collectionId);
      findField(collection, id);
      const holders = await tx.collectionEntry.findMany({
        where: { collectionId, values: { some: { fieldId: id } } },
        select: { id: true },
      });
      const where = { id: { in: holders.map((entry) => entry.id) } };

      await tx.fieldDefinition.delete({ where: { id } });
      await tx.collectionEntry.updateMany({ where, data: { updatedAt: new Date() } });
      const changed = await tx.collectionEntry.findMany({
        where: { ...where, status: 'published' },
        include: WITH_VALUES,
      });
      const fields = collection.fields.filter((field) => field.id !== id);
      return { collection: { ...collection, fields }, changed };
    });
    await this.entries.announceUpdated(collection, changed);
  }
}

function findField(collection: StoredCollection, id: string): StoredField {
  const field = collection.fields.find((candidate) => candidate.id === id);
  if (!field) throw new NotFoundException('Field not found');
  return field;
}

async function refuseEmptyValues(
  tx: Prisma.TransactionClient,
  collectionId: string,
  field: StoredField,
): Promise<void> {
  const empty = await tx.collectionEntry.count({
    where: { collectionId, values: { none: { fieldId: field.id } } },
  });
  if (empty > 0) {
    throw new ConflictException(
      `${empty} ${empty === 1 ? 'entry has' : 'entries have'} no value for ${field.label}, archived ones included. Fill it in there, then make it required.`,
    );
  }
}

// Turning unique on gives every value its key, and turning it off takes them away.
async function saveUniqueKeys(
  tx: Prisma.TransactionClient,
  field: StoredField,
): Promise<void> {
  const rows = await tx.collectionEntryValue.findMany({
    where: { fieldId: field.id },
    select: { entryId: true, value: true },
  });
  const keys = rows.map((row) => uniqueKey(field, row.value as FieldValue));
  if (field.isUnique && new Set(keys).size < keys.length) {
    throw new ConflictException(
      `Some entries share the same ${field.label}, archived ones included. Change those, then make it unique.`,
    );
  }
  await tx.$executeRaw`
    UPDATE "collection_entry_values" AS held
    SET "unique_key" = item."unique_key"
    FROM unnest(${rows.map((row) => row.entryId)}::text[], ${keys}::text[])
      AS item("entry_id", "unique_key")
    WHERE held."field_id" = ${field.id} AND held."entry_id" = item."entry_id"
  `;
}
