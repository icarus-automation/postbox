import { BadRequestException } from '@nestjs/common';
import { FieldType, LeadChannel } from '@prisma/client';

import { parseFieldValues } from '../fields/field-values';
import type { FieldValue, FieldValueChanges } from '../fields/types/fields.types';
import { LEAD_WHY_KEY } from './fields/lead-system-fields';
import type { LeadField } from './types/leads.types';

export type LeadValueChanges = FieldValueChanges<LeadField>;

export type LeadLookup = { field: LeadField; value: FieldValue };

const AGENT_REASON_REQUIRED = `values.${LEAD_WHY_KEY} is required on agent leads, which an admin API key files`;
const FORM_REASON_REFUSED = `values.${LEAD_WHY_KEY} is only kept on agent leads`;

// The reason a lead is worth a message belongs to agent leads. The channel, not
// the field definition, says whether it is required.
function isRequiredOn(field: LeadField, channel: LeadChannel): boolean {
  return field.key === LEAD_WHY_KEY
    ? channel === LeadChannel.agent
    : field.isRequired;
}

function requiredMessage(field: LeadField): string {
  return field.key === LEAD_WHY_KEY
    ? AGENT_REASON_REQUIRED
    : `values.${field.key} is required`;
}

// The field checks every record shares, plus the rule for whyLead. `channel` is the
// lead's: a form lead never keeps whyLead, so a website that still sends it on create
// has it dropped, and a person cannot type one in later.
export function parseLeadValues(
  fields: LeadField[],
  input: Record<string, unknown>,
  mode: 'create' | 'update',
  channel: LeadChannel,
): LeadValueChanges {
  const refusesWhy = (field: LeadField) =>
    field.key === LEAD_WHY_KEY && channel === LeadChannel.form;
  const dropsWhy = mode === 'create' && fields.some(refusesWhy);

  return parseFieldValues(
    fields,
    dropsWhy
      ? Object.fromEntries(
          Object.entries(input).filter(([key]) => key !== LEAD_WHY_KEY),
        )
      : input,
    mode,
    {
      fieldName: 'a lead field',
      isRequired: (field) => isRequiredOn(field, channel),
      requiredMessage,
      refusal: (field) => (refusesWhy(field) ? FORM_REASON_REFUSED : null),
    },
  );
}

// Reads an exact-match lookup such as field=source&value=<url>. The value is only
// parsed, never held to the field's current rules, so a lead that still holds a
// removed select option can be found.
export function parseLeadLookup(
  fields: LeadField[],
  key: string,
  value: string,
): LeadLookup {
  const field = fields.find((candidate) => candidate.key === key);

  if (!field) {
    throw new BadRequestException([`field ${key} is not a lead field`]);
  }
  if (field.isReadOnly) {
    throw new BadRequestException([`field ${key} is read-only`]);
  }
  if (field.type === FieldType.boolean) {
    if (value !== 'true' && value !== 'false') {
      throw new BadRequestException([
        `value must be true or false for field ${key}`,
      ]);
    }
    return { field, value: value === 'true' };
  }
  if (field.type !== FieldType.number) return { field, value };

  const number = Number(value);

  if (value.trim() === '' || !Number.isFinite(number)) {
    throw new BadRequestException([`value must be a number for field ${key}`]);
  }

  return { field, value: number };
}
