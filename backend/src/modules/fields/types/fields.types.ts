import type { FieldCollection, FieldDefinition } from '@prisma/client';

// A yes/no field holds a boolean, a number field a number, and every other type text.
// An image field holds the id of its media row.
export type FieldValue = string | number | boolean;

// What a value is checked against.
export type ValueField = Pick<
  FieldDefinition,
  'id' | 'key' | 'type' | 'options' | 'isRequired' | 'isReadOnly'
>;

export type FieldValueChanges<F> = {
  set: { field: F; value: FieldValue }[];
  clear: F[];
};

// What a field belongs to: a built-in set, or one of the organization's collections.
export type FieldOwner =
  | { organizationId: string; collection: FieldCollection }
  | { organizationId: string; collectionId: string };
