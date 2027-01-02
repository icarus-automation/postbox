import { z } from 'zod'
import { storedText, textProblem } from '@/features/fields/field-values'
import type { LeadField } from '@/features/lead-fields/lead-fields'
import type { LeadValues } from './leads'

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
            const message = textProblem(field, text, required)
            if (message) context.addIssue({ code: 'custom', message })
          }),
        ]
      }),
    ),
  )
}

/** Only the values that differ from what the lead held when editing started. */
export function changedValues(
  fields: readonly LeadField[],
  form: FormValues,
  before: LeadValues,
): LeadValues {
  const changes: LeadValues = {}
  for (const field of fields) {
    const next = storedText(field, form[field.key] ?? '')
    if (next !== (before[field.key] ?? null)) changes[field.key] = next
  }
  return changes
}
