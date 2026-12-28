import { z } from 'zod'
import type { LeadField, LeadFieldType } from '@/features/lead-fields/lead-fields'
import { isHttpUrl } from '@/lib/links'
import type { LeadValue, LeadValues } from './leads'

/** The longest value the API takes for each type. */
const MAX_LENGTH: Partial<Record<LeadFieldType, number>> = {
  text: 500,
  long_text: 5000,
  url: 2048,
}

const NUMBER_PATTERN = /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i

/** What each control holds, as text. An empty one stands for no value. */
export type FormValues = Record<string, string>

export function formValues(fields: readonly LeadField[], values: LeadValues): FormValues {
  return Object.fromEntries(fields.map(({ key }) => [key, String(values[key] ?? '')]))
}

/**
 * The checks the API runs on a change, so most mistakes show before a save. Clearing a
 * required value is an error. Leaving one empty is not when the lead never had it, because
 * a lead can be older than the rule.
 */
export function valuesSchema(fields: readonly LeadField[], before: LeadValues) {
  return z.object(
    Object.fromEntries(
      fields.map((field) => {
        const required = field.isRequired && (before[field.key] ?? null) !== null
        return [
          field.key,
          z.string().superRefine((text, context) => {
            const message = problem(field, text, required)
            if (message) context.addIssue({ code: 'custom', message })
          }),
        ]
      }),
    ),
  )
}

function problem(field: LeadField, text: string, required: boolean): string | null {
  if (text.trim() === '') return required ? `${field.label} is required.` : null

  const max = MAX_LENGTH[field.type]
  if (max !== undefined && text.length > max) return `Use ${max} characters or fewer.`
  if (field.type === 'url' && !isHttpUrl(text)) {
    return 'Enter a link that starts with http:// or https://.'
  }
  if (field.type === 'number' && !isNumber(text)) return 'Enter a number, such as 1200 or 99.5.'
  return null
}

function isNumber(text: string): boolean {
  return NUMBER_PATTERN.test(text.trim()) && Number.isFinite(Number(text))
}

/** What a control holds, in the shape the API stores. */
function storedValue(field: LeadField, text: string): LeadValue {
  if (text.trim() === '') return null
  if (field.type === 'number') return Number(text)
  // The API refuses a link with space around it, which pasting often adds.
  return field.type === 'url' ? text.trim() : text
}

/** Only the values that differ from what the lead held when editing started. */
export function changedValues(
  fields: readonly LeadField[],
  form: FormValues,
  before: LeadValues,
): LeadValues {
  const changes: LeadValues = {}
  for (const field of fields) {
    const next = storedValue(field, form[field.key] ?? '')
    if (next !== (before[field.key] ?? null)) changes[field.key] = next
  }
  return changes
}

/** The API names keys, as in `values.dealSize must be a number`. People know the labels. */
export function withFieldLabels(message: string, fields: readonly LeadField[]): string {
  return fields.reduce(
    (text, field) => text.replaceAll(`values.${field.key} `, `${field.label} `),
    message,
  )
}
