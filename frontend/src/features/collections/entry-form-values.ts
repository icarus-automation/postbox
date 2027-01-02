import { z } from 'zod'
import type { MediaRef, PostImage } from '@/features/blog/posts'
import { storedText, textProblem } from '@/features/fields/field-values'
import type { FieldValue } from '@/features/fields/fields'
import { ApiError, errorMessage } from '@/lib/api'
import type { CollectionField } from './collections'
import type { EntryValue, EntryValues } from './entries'

/** What a control holds: text for most fields, a switch for yes/no, and a whole image. */
export type ControlValue = string | boolean | PostImage | null

export interface EntryForm {
  values: Record<string, ControlValue>
  isPublished: boolean
}

export function isImage(value: ControlValue | EntryValue | undefined): value is MediaRef {
  return typeof value === 'object' && value !== null
}

export function controlValues(
  fields: readonly CollectionField[],
  held: EntryValues,
): Record<string, ControlValue> {
  return Object.fromEntries(
    fields.map(({ key, type }): [string, ControlValue] => {
      const value = held[key] ?? null
      if (type === 'image') return [key, isImage(value) ? value : null]
      if (type === 'boolean') return [key, value === true]
      return [key, isImage(value) || value === null ? '' : String(value)]
    }),
  )
}

/** The checks the API runs too, so most mistakes show before a save. */
export function entrySchema(fields: readonly CollectionField[]) {
  return z.object({
    values: z.object(
      Object.fromEntries(
        fields.map((field) => [
          field.key,
          z.custom<ControlValue>().superRefine((value, context) => {
            const message = problem(field, value)
            if (message) context.addIssue({ code: 'custom', message })
          }),
        ]),
      ),
    ),
    isPublished: z.boolean(),
  })
}

function problem(field: CollectionField, value: ControlValue): string | null {
  // A switch always says yes or no.
  if (field.type === 'boolean') return null
  if (field.type === 'image') {
    return field.isRequired && value === null ? `${field.label} is required.` : null
  }
  return textProblem(field, typeof value === 'string' ? value : '', field.isRequired)
}

/**
 * Only the values that differ from what the entry holds. A switch counts as off where the
 * entry has no answer yet, so saving the form stores the "no" that it shows.
 */
export function changedValues(
  fields: readonly CollectionField[],
  form: Record<string, ControlValue>,
  held: EntryValues,
): Record<string, FieldValue> {
  const changes: Record<string, FieldValue> = {}
  for (const field of fields) {
    const before = held[field.key] ?? null
    const next = toStored(field, form[field.key] ?? null)
    if (next !== (isImage(before) ? before.id : before)) changes[field.key] = next
  }
  return changes
}

function toStored(field: CollectionField, value: ControlValue): FieldValue {
  if (isImage(value)) return value.id
  return typeof value === 'string' ? storedText(field, value) : value
}

interface Refusal {
  /** What to say at each field, by key. */
  fields: Map<string, string>
  other: string | null
}

/** Sorts what the API refused by the field it is about, as in `values.email must be…`. */
export function readRefusal(error: unknown, fields: readonly CollectionField[]): Refusal {
  const byField = new Map<string, string>()
  const other: string[] = []

  for (const line of error instanceof ApiError ? error.messages : []) {
    const [, key, reason = ''] = /^values\.(\w+) (.+)$/.exec(line) ?? []
    const field = fields.find((candidate) => candidate.key === key)
    if (!field) other.push(line)
    else if (reason === 'is already used by another entry') {
      byField.set(
        field.key,
        'Another entry already uses this value. Archived entries count too.',
      )
    } else byField.set(field.key, `${field.label} ${reason}.`)
  }

  if (byField.size > 0) return { fields: byField, other: other.join('. ') || null }
  return { fields: byField, other: errorMessage(error, 'Could not save it. Try again.') }
}
