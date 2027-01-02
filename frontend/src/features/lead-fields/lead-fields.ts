import { queryOptions } from '@tanstack/react-query'
import type { Field, FieldType } from '@/features/fields/fields'
import { api } from '@/lib/api'

/** One field of a lead. Each organization has the built-in ones and may add its own. */
export interface LeadField extends Field {
  /** Set by the API itself, so nobody edits it as a value. */
  isReadOnly: boolean
  isSystem: boolean
}

/** The types someone can add. Only the API makes a date and time field. */
export const LEAD_FIELD_TYPES: readonly FieldType[] = [
  'text',
  'long_text',
  'number',
  'select',
  'url',
  'email',
  'boolean',
  'date',
]

/** Every field, in the order leads show them. */
export const leadFieldsQuery = queryOptions({
  queryKey: ['lead-fields'],
  queryFn: ({ signal }) => api<LeadField[]>('/leads/fields', { signal }),
})

export interface NewLeadField {
  key: string
  label: string
  type: FieldType
  isRequired: boolean
  options?: string[]
}

export function createLeadField(field: NewLeadField): Promise<LeadField> {
  return api<LeadField>('/leads/fields', { method: 'POST', body: field })
}
