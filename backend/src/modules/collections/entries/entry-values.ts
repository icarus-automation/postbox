import { createHash } from 'node:crypto';

import { BadRequestException, ConflictException } from '@nestjs/common';
import { FieldType, type Prisma } from '@prisma/client';

import type { MediaService, SizedMedia } from '../../blog/media/media.service';
import { parseFieldValues } from '../../fields/field-values';
import type {
  FieldValue,
  FieldValueChanges,
} from '../../fields/types/fields.types';
import type { StoredCollection, StoredField } from '../collection-store';

export const WITH_VALUES = {
  values: { select: { fieldId: true, value: true } },
} satisfies Prisma.CollectionEntryInclude;

export type StoredEntry = Prisma.CollectionEntryGetPayload<{
  include: typeof WITH_VALUES;
}>;

type Changes = FieldValueChanges<StoredField>;

// What two values have in common when they count as the same one. It is a hash, because
// long text does not fit in an index.
export function uniqueKey(
  field: Pick<StoredField, 'type' | 'isUnique'>,
  value: FieldValue,
): string | null {
  if (!field.isUnique) return null;
  const compared =
    field.type === FieldType.email ? String(value).toLowerCase() : value;
  return createHash('sha256').update(JSON.stringify(compared)).digest('hex');
}

export function toValueRow({ field, value }: Changes['set'][number]) {
  return { fieldId: field.id, value, uniqueKey: uniqueKey(field, value) };
}

// Checks values against the collection's fields, and against what is stored: the
// images have to be the organization's own, and a unique value has to be free.
// `entryId` is the entry they are for, or null for a new one.
export async function parseEntryValues(
  tx: Prisma.TransactionClient,
  media: MediaService,
  collection: StoredCollection,
  entryId: string | null,
  input: Record<string, unknown>,
): Promise<Changes> {
  const changes = parseFieldValues(
    collection.fields,
    input,
    entryId === null ? 'create' : 'update',
    { fieldName: 'a field of this collection' },
  );

  const images = changes.set.filter(({ field }) => field.type === FieldType.image);
  const found = await media.findMedia(
    collection.organizationId,
    images.map(({ value }) => String(value)),
    tx,
  );
  const missing = images.filter(({ value }) => !found.has(String(value)));
  if (missing.length > 0) {
    throw new BadRequestException(
      missing.map(({ field }) => `values.${field.key} must be the id of an uploaded image`),
    );
  }

  const unique = changes.set.map(toValueRow).filter((row) => row.uniqueKey !== null);
  if (unique.length > 0) {
    const taken = await tx.collectionEntryValue.findMany({
      where: {
        OR: unique.map(({ fieldId, uniqueKey: key }) => ({ fieldId, uniqueKey: key })),
        ...(entryId !== null && { entryId: { not: entryId } }),
      },
      select: { field: { select: { key: true } } },
    });
    if (taken.length > 0) {
      throw new ConflictException(
        taken.map(({ field }) => `values.${field.key} is already used by another entry`),
      );
    }
  }

  return changes;
}

// Drops what the entry already holds, so saving it unchanged changes nothing.
export function newChanges(entry: StoredEntry, changes: Changes): Changes {
  const held = new Map(entry.values.map(({ fieldId, value }) => [fieldId, value]));
  return {
    set: changes.set.filter(({ field, value }) => held.get(field.id) !== value),
    clear: changes.clear.filter((field) => held.has(field.id)),
  };
}

/** The ids of every image these entries hold. */
export function imageIds(
  collection: StoredCollection,
  entries: readonly StoredEntry[],
): string[] {
  const imageFields = new Set(
    collection.fields
      .filter((field) => field.type === FieldType.image)
      .map((field) => field.id),
  );
  return entries.flatMap((entry) =>
    entry.values
      .filter(({ fieldId }) => imageFields.has(fieldId))
      .map(({ value }) => value as string),
  );
}

/** An entry's values by field key, in field order, with null where one is empty. */
export function readValues<Image>(
  collection: StoredCollection,
  entry: StoredEntry,
  images: ReadonlyMap<string, SizedMedia>,
  toImage: (media: SizedMedia) => Image,
): Record<string, FieldValue | Image | null> {
  const held = new Map(
    entry.values.map(({ fieldId, value }) => [fieldId, value as FieldValue]),
  );
  const values: Record<string, FieldValue | Image | null> = {};
  for (const field of collection.fields) {
    const value = held.get(field.id) ?? null;
    if (field.type === FieldType.image) {
      const image = images.get(String(value));
      values[field.key] = image ? toImage(image) : null;
    } else {
      values[field.key] = value;
    }
  }
  return values;
}
