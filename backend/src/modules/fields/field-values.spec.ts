import { BadRequestException } from '@nestjs/common';
import { FieldType } from '@prisma/client';

import { parseFieldValues } from './field-values';
import type { ValueField } from './types/fields.types';

function field(type: FieldType, overrides: Partial<ValueField> = {}): ValueField {
  return {
    id: `field-${type}`,
    key: type,
    type,
    options: [],
    isRequired: false,
    isReadOnly: false,
    ...overrides,
  };
}

const parse = (
  fields: ValueField[],
  input: Record<string, unknown>,
  mode: 'create' | 'update' = 'create',
) => parseFieldValues(fields, input, mode, { fieldName: 'a field of this collection' });

function problems(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    if (error instanceof BadRequestException) {
      return (error.getResponse() as { message: unknown }).message;
    }
    throw error;
  }
  return null;
}

describe('parseFieldValues', () => {
  it.each([
    [FieldType.email, 'ana@acme.com'],
    [FieldType.email, 'Ana.Cruz+cms@Acme.co.uk'],
    [FieldType.boolean, true],
    [FieldType.boolean, false],
    [FieldType.image, 'media-1'],
  ])('takes %s %j as it is', (type, value) => {
    const only = field(type);
    expect(parse([only], { [type]: value })).toEqual({
      set: [{ field: only, value }],
      clear: [],
    });
  });

  it.each([
    [FieldType.email, 'ana', 'must be an email address'],
    [FieldType.email, 'ana@acme', 'must be an email address'],
    [FieldType.email, ` ana@acme.com`, 'must be an email address'],
    [FieldType.email, `${'a'.repeat(250)}@acme.com`, 'must be an email address'],
    [FieldType.email, 7, 'must be an email address'],
    [FieldType.boolean, 'true', 'must be true or false'],
    [FieldType.boolean, 1, 'must be true or false'],
    [FieldType.image, '', 'must be the id of an uploaded image'],
    [FieldType.image, { id: 'media-1' }, 'must be the id of an uploaded image'],
  ])('refuses %s %j', (type, value, problem) => {
    expect(problems(() => parse([field(type)], { [type]: value }))).toEqual([
      `values.${type} ${problem}`,
    ]);
  });

  it('reports every problem at once', () => {
    const fields = [
      field(FieldType.text, { isRequired: true }),
      field(FieldType.email),
      field(FieldType.datetime, { isReadOnly: true }),
    ];
    expect(
      problems(() => parse(fields, { email: 'ana', datetime: '2027-01-01', nickname: 'An' })),
    ).toEqual([
      'values.email must be an email address',
      'values.datetime is read-only',
      'values.nickname is not a field of this collection',
      'values.text is required',
    ]);
  });

  it('counts a null as absent on create and clears the value on update', () => {
    const email = field(FieldType.email);
    expect(parse([email], { email: null })).toEqual({ set: [], clear: [] });
    expect(parse([email], { email: null }, 'update')).toEqual({ set: [], clear: [email] });
  });

  it('asks for a required field on create, and only refuses to clear it on update', () => {
    const agreed = field(FieldType.boolean, { isRequired: true });
    expect(problems(() => parse([agreed], {}))).toEqual(['values.boolean is required']);
    expect(parse([agreed], {}, 'update')).toEqual({ set: [], clear: [] });
    expect(problems(() => parse([agreed], { boolean: null }, 'update'))).toEqual([
      'values.boolean is required',
    ]);
    // No is an answer.
    expect(parse([agreed], { boolean: false }).set).toHaveLength(1);
  });
});
