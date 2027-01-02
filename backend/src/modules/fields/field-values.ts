import { BadRequestException } from '@nestjs/common';
import { FieldType } from '@prisma/client';
import { isEmail, isISO8601, isURL } from 'class-validator';

import type {
  FieldValue,
  FieldValueChanges,
  ValueField,
} from './types/fields.types';

const TEXT_MAX_LENGTH = 500;
const LONG_TEXT_MAX_LENGTH = 5000;
const URL_MAX_LENGTH = 2048;
const EMAIL_MAX_LENGTH = 254;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isNonBlankText(value: unknown, maxLength: number): boolean {
  return (
    typeof value === 'string' &&
    value.trim() !== '' &&
    value.length <= maxLength
  );
}

// Says why a value does not fit its field, or returns null when it does.
function describeInvalidValue(
  field: ValueField,
  value: unknown,
): string | null {
  switch (field.type) {
    case FieldType.text:
      return isNonBlankText(value, TEXT_MAX_LENGTH)
        ? null
        : `must be non-blank text of at most ${TEXT_MAX_LENGTH} characters`;
    case FieldType.long_text:
      return isNonBlankText(value, LONG_TEXT_MAX_LENGTH)
        ? null
        : `must be non-blank text of at most ${LONG_TEXT_MAX_LENGTH} characters`;
    case FieldType.url:
      return typeof value === 'string' &&
        value.length <= URL_MAX_LENGTH &&
        isURL(value, { require_protocol: true, protocols: ['http', 'https'] })
        ? null
        : `must be an http or https URL of at most ${URL_MAX_LENGTH} characters`;
    case FieldType.email:
      return typeof value === 'string' &&
        value.length <= EMAIL_MAX_LENGTH &&
        isEmail(value)
        ? null
        : 'must be an email address';
    case FieldType.select:
      return typeof value === 'string' && field.options.includes(value)
        ? null
        : `must be one of: ${field.options.join(', ')}`;
    case FieldType.number:
      return typeof value === 'number' && Number.isFinite(value)
        ? null
        : 'must be a number';
    case FieldType.boolean:
      return typeof value === 'boolean' ? null : 'must be true or false';
    case FieldType.date:
      return typeof value === 'string' &&
        DATE_PATTERN.test(value) &&
        isISO8601(value, { strict: true })
        ? null
        : 'must be a date formatted YYYY-MM-DD';
    case FieldType.datetime:
      return typeof value === 'string' && isISO8601(value, { strict: true })
        ? null
        : 'must be an ISO 8601 date-time';
    // Whether the organization has that image is for the caller to look up.
    case FieldType.image:
      return isNonBlankText(value, TEXT_MAX_LENGTH)
        ? null
        : 'must be the id of an uploaded image';
  }
}

type ValueRules<F> = {
  // What the fields belong to, for the message about a key that is not one of them.
  fieldName: string;
  isRequired?: (field: F) => boolean;
  requiredMessage?: (field: F) => string;
  // Why this field takes no value here, whatever it is, or null when it does.
  refusal?: (field: F) => string | null;
};

// Checks a values payload against its fields and collects every problem into one
// 400. Unknown and read-only keys are refused. On create a null counts as absent and
// every required field must be given. On update only the given keys change, and null
// clears a value.
export function parseFieldValues<F extends ValueField>(
  fields: F[],
  input: Record<string, unknown>,
  mode: 'create' | 'update',
  rules: ValueRules<F>,
): FieldValueChanges<F> {
  const {
    fieldName,
    isRequired = (field) => field.isRequired,
    requiredMessage = (field) => `values.${field.key} is required`,
    refusal = () => null,
  } = rules;
  const fieldsByKey = new Map(fields.map((field) => [field.key, field]));
  const changes: FieldValueChanges<F> = { set: [], clear: [] };
  const errors: string[] = [];

  for (const [key, value] of Object.entries(input)) {
    const field = fieldsByKey.get(key);

    if (!field) {
      errors.push(`values.${key} is not ${fieldName}`);
    } else if (field.isReadOnly) {
      errors.push(`values.${key} is read-only`);
    } else if (value === null) {
      if (isRequired(field)) errors.push(requiredMessage(field));
      else if (mode === 'update') changes.clear.push(field);
    } else {
      const refused = refusal(field);
      const problem = describeInvalidValue(field, value);

      if (refused) errors.push(refused);
      else if (problem) errors.push(`values.${key} ${problem}`);
      else changes.set.push({ field, value: value as FieldValue });
    }
  }

  if (mode === 'create') {
    for (const field of fields) {
      if (isRequired(field) && !Object.hasOwn(input, field.key)) {
        errors.push(requiredMessage(field));
      }
    }
  }

  if (errors.length > 0) throw new BadRequestException(errors);

  return changes;
}
