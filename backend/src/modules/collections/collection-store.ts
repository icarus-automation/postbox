import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { FIELD_ORDER } from '../fields/field-definitions';
import type { OrganizationCollection } from './types/collections.types';

export const COLLECTION_FIELD_SELECT = {
  id: true,
  key: true,
  label: true,
  type: true,
  options: true,
  isRequired: true,
  isUnique: true,
  isReadOnly: true,
  position: true,
} satisfies Prisma.FieldDefinitionSelect;

export const COLLECTION_SELECT = {
  id: true,
  organizationId: true,
  key: true,
  name: true,
  order: true,
  fields: { select: COLLECTION_FIELD_SELECT, orderBy: FIELD_ORDER },
  // A webhook names the organization by its slug.
  organization: { select: { slug: true } },
  _count: { select: { entries: true } },
} satisfies Prisma.CollectionSelect;

export type StoredCollection = Prisma.CollectionGetPayload<{
  select: typeof COLLECTION_SELECT;
}>;
export type StoredField = StoredCollection['fields'][number];

// Writes to one collection take turns. Without that, a field could turn required or
// unique while an entry that breaks the rule is on its way in.
export async function lockCollection(
  tx: Prisma.TransactionClient,
  organizationId: string,
  id: string,
): Promise<StoredCollection> {
  await tx.$queryRaw`
    SELECT 1 FROM "collections"
    WHERE "id" = ${id} AND "organization_id" = ${organizationId}
    FOR UPDATE
  `;
  const collection = await tx.collection.findFirst({
    where: { id, organizationId },
    select: COLLECTION_SELECT,
  });
  if (!collection) throw new NotFoundException('Collection not found');
  return collection;
}

export function toCollectionJson(
  collection: StoredCollection,
): OrganizationCollection {
  return {
    id: collection.id,
    key: collection.key,
    name: collection.name,
    order: collection.order,
    fields: collection.fields.map(toFieldJson),
    entryCount: collection._count.entries,
  };
}

export function toFieldJson({
  id,
  key,
  label,
  type,
  options,
  isRequired,
  isUnique,
  position,
}: StoredField): OrganizationCollection['fields'][number] {
  return { id, key, label, type, options, isRequired, isUnique, position };
}
