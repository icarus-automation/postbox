import type { LeadField, LeadFieldType } from '@/features/lead-fields/lead-fields'

/** `number` fields hold numbers, every other type holds text, and an unset field holds null. */
export type LeadValue = string | number | null
export type LeadValues = Record<string, LeadValue>

/** How a lead came in: the website form, or an agent using an admin API key. */
export type LeadChannel = 'form' | 'agent'

/** Something the same person sent later, matched by email or phone. */
export interface LeadSubmission {
  id: string
  channel: LeadChannel
  /** Only the keys that were sent. */
  values: LeadValues
  createdAt: string
}

export interface Lead {
  id: string
  channel: LeadChannel
  /** An agent found this person, and they have since sent the website form. */
  nowInbound: boolean
  values: LeadValues
  /** Oldest first. */
  submissions: LeadSubmission[]
  /** Not a status. An archived lead keeps the status it had. */
  isArchived: boolean
  createdAt: string
  updatedAt: string
}

export interface LeadPage {
  data: Lead[]
  meta: { total: number; page: number; limit: number; lastPage: number }
}

/** The built-in select that has its own control and its own filter. */
export const STATUS_KEY = 'status'

/** Why an agent thinks this is a lead. Agent leads must hold it, and form leads never do. */
export const WHY_LEAD_KEY = 'whyLead'

/** `New` for `new`. */
export function statusLabel(status: string): string {
  return status.charAt(0).toUpperCase() + status.slice(1)
}

/** The status a lead is at, or null when the API sent none. */
export function leadStatus(lead: Lead): string | null {
  const status = lead.values[STATUS_KEY]
  return typeof status === 'string' ? status : null
}

export function isEmptyValue(value: LeadValue | undefined): value is null | undefined | '' {
  return value === undefined || value === null || value === ''
}

/** The field that names a lead, which is the first text field. */
export function titleField(fields: readonly LeadField[]): LeadField | null {
  return fields.find((field) => field.type === 'text') ?? null
}

export function leadTitle(lead: Lead, fields: readonly LeadField[]): string {
  const field = titleField(fields)
  const value = field ? lead.values[field.key] : null
  return typeof value === 'string' && value.trim() !== '' ? value : 'Untitled lead'
}

/**
 * The fields that apply to one lead. A form lead never has a reason, so the field is left
 * out. An agent lead must have one, so there it is required.
 */
export function fieldsFor(lead: Lead, fields: readonly LeadField[]): LeadField[] {
  return fields.flatMap((field) => {
    if (field.key !== WHY_LEAD_KEY) return [field]
    return lead.channel === 'agent' ? [{ ...field, isRequired: true }] : []
  })
}

/** True for a select value the field no longer offers. Leads that hold one keep it. */
export function isRetiredOption(field: LeadField, value: LeadValue): value is string {
  return field.type === 'select' && typeof value === 'string' && !field.options.includes(value)
}

/** The types that fit a table cell. Long text and links wait until someone picks them. */
const SHORT_TYPES: readonly LeadFieldType[] = ['text', 'select', 'number', 'date', 'datetime']

const DEFAULT_COLUMN_LIMIT = 5

/** The columns the table opens with, few enough that it does not scroll sideways. */
export function defaultColumnKeys(fields: readonly LeadField[]): string[] {
  const title = titleField(fields)
  const keys = fields
    .filter((field) => SHORT_TYPES.includes(field.type))
    .slice(0, DEFAULT_COLUMN_LIMIT)
    .map((field) => field.key)
  return title && !keys.includes(title.key) ? [title.key, ...keys] : keys
}
