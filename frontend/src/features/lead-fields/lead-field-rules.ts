import { z } from 'zod'
import type { CustomFieldType } from './lead-fields'

const KEY_MAX_LENGTH = 40
const LABEL_MAX_LENGTH = 80
const OPTIONS_MAX = 100
const OPTION_MAX_LENGTH = 80

export const KEY_TAKEN = 'Another field already uses this key.'

export const CUSTOM_FIELD_TYPES = [
  'text',
  'long_text',
  'number',
  'select',
  'url',
  'date',
] as const satisfies readonly CustomFieldType[]

/**
 * A camelCase key made from a label: `Deal size` becomes `dealSize`. Accents drop to their
 * base letter. A key starts with a letter, so anything before the first one goes.
 */
export function keyFromLabel(label: string): string {
  return label
    .normalize('NFKD')
    .replace(/\p{Mark}/gu, '')
    .replace(/^[^A-Za-z]+/, '')
    .split(/[^A-Za-z0-9]+/)
    .map((word, index) =>
      index === 0 ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
    )
    .join('')
    .slice(0, KEY_MAX_LENGTH)
}

/** One option per line. Blank lines and the space around an option do not count. */
export function parseOptions(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '')
}

/** What is wrong with a select's options, or null when nothing is. */
export function optionsProblem(options: readonly string[]): string | null {
  if (options.length === 0) return 'Add at least one option.'
  if (options.length > OPTIONS_MAX) return `Use ${OPTIONS_MAX} options or fewer.`
  if (options.some((option) => option.length > OPTION_MAX_LENGTH)) {
    return `Keep each option to ${OPTION_MAX_LENGTH} characters or fewer.`
  }
  const repeated = options.find((option, index) => options.indexOf(option) !== index)
  return repeated === undefined ? null : `"${repeated}" is listed more than once.`
}

/** The rules for a new field. `takenKeys` are the ones other fields use. */
export function newLeadFieldSchema(takenKeys: readonly string[]) {
  return z
    .object({
      label: z
        .string()
        .trim()
        .min(1, 'Enter a label.')
        .max(LABEL_MAX_LENGTH, `Use ${LABEL_MAX_LENGTH} characters or fewer.`),
      type: z.enum(CUSTOM_FIELD_TYPES),
      /** One per line. Only a select uses them. */
      options: z.string(),
      isRequired: z.boolean(),
      key: z
        .string()
        .min(1, 'Enter a key.')
        .refine((key) => !takenKeys.includes(key), KEY_TAKEN)
        .max(KEY_MAX_LENGTH, `Use ${KEY_MAX_LENGTH} characters or fewer.`)
        .regex(
          /^[a-z][a-zA-Z0-9]*$/,
          'Start with a lowercase letter, then use only letters and digits.',
        ),
    })
    .check(
      z.superRefine((draft, context) => {
        const problem = draft.type === 'select' ? optionsProblem(parseOptions(draft.options)) : null
        if (problem) context.addIssue({ code: 'custom', path: ['options'], message: problem })
      }),
    )
}

/** What the form holds while someone fills it in. */
export type LeadFieldDraft = z.input<ReturnType<typeof newLeadFieldSchema>>
