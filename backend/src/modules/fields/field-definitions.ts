import { BadRequestException } from '@nestjs/common';
import { FieldType, type Prisma } from '@prisma/client';

import type { CreateFieldDTO } from './dto/create-field.dto';
import type { FieldOwner } from './types/fields.types';

// The order every set of fields reads in.
export const FIELD_ORDER = [
  { position: 'asc' },
  { createdAt: 'asc' },
] satisfies Prisma.FieldDefinitionOrderByWithRelationInput[];

// A new field as it is stored, at the end of its owner's fields.
export async function newField(
  db: Prisma.TransactionClient,
  owner: FieldOwner,
  body: CreateFieldDTO & { type: FieldType },
) {
  if (body.type === FieldType.select && !body.options) {
    throw new BadRequestException(['options are required on select fields']);
  }
  refuseStrayOptions(body.type, body.options);

  const last = await db.fieldDefinition.findFirst({
    where: owner,
    select: { position: true },
    orderBy: { position: 'desc' },
  });

  return {
    ...owner,
    key: body.key,
    label: body.label,
    type: body.type,
    options: body.options ?? [],
    isRequired: body.isRequired ?? false,
    position: (last?.position ?? -1) + 1,
  } satisfies Prisma.FieldDefinitionUncheckedCreateInput;
}

export function refuseStrayOptions(
  type: FieldType,
  options: string[] | undefined,
): void {
  if (type !== FieldType.select && options !== undefined) {
    throw new BadRequestException([
      'options are only allowed on select fields',
    ]);
  }
}
