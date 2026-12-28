import { queryOptions } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type LeadFieldType = 'text' | 'long_text' | 'number' | 'select' | 'url' | 'date' | 'datetime'

/** The types someone can add. Only the API makes a date and time field. */
export type CustomFieldType = Exclude<LeadFieldType, 'datetime'>

/** One field of a lead. Each organization has the built-in ones and may add its own. */
export interface LeadField {
  id: string
  /** Names the field in the API. It never changes. */
  key: string
  label: string
  type: LeadFieldType
  /** What a select offers. Empty for every other type. */
  options: string[]
  isRequired: boolean
  /** Set by the API itself, so nobody edits it as a value. */
  isReadOnly: boolean
  isSystem: boolean
  position: number
}

export const LEAD_FIELD_TYPE_NAMES: Record<LeadFieldType, string> = {
  text: 'Text',
  long_text: 'Long text',
  number: 'Number',
  select: 'Select',
  url: 'URL',
  date: 'Date',
  datetime: 'Date and time',
}

/** Every field, in the order leads show them. */
export const leadFieldsQuery = queryOptions({
  queryKey: ['lead-fields'],
  queryFn: ({ signal }) => api<LeadField[]>('/leads/fields', { signal }),
})

export interface NewLeadField {
  key: string
  label: string
  type: CustomFieldType
  isRequired: boolean
  options?: string[]
}

export function createLeadField(field: NewLeadField): Promise<LeadField> {
  return api<LeadField>('/leads/fields', { method: 'POST', body: field })
}
