import { isHttpUrl } from '@/lib/links'
import type { Field, FieldType, FieldValue } from './fields'

/** The longest value the API takes for each type. */
const MAX_LENGTH: Partial<Record<FieldType, number>> = {
  text: 500,
  long_text: 5000,
  url: 2048,
  email: 254,
}

const NUMBER_PATTERN = /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** What the API would refuse about the text in a control, or null when nothing is wrong. */
export function textProblem(field: Field, text: string, required: boolean): string | null {
  if (text.trim() === '') return required ? `${field.label} is required.` : null

  const max = MAX_LENGTH[field.type]
  if (max !== undefined && text.length > max) return `Use ${max} characters or fewer.`
  if (field.type === 'url' && !isHttpUrl(text)) {
    return 'Enter a link that starts with http:// or https://.'
  }
  if (field.type === 'email' && !EMAIL_PATTERN.test(text.trim())) {
    return 'Enter an email address, such as name@example.com.'
  }
  if (field.type === 'number' && !isNumber(text)) return 'Enter a number, such as 1200 or 99.5.'
  return null
}

function isNumber(text: string): boolean {
  return NUMBER_PATTERN.test(text.trim()) && Number.isFinite(Number(text))
}

/** The text in a control, in the shape the API stores. */
export function storedText(field: Field, text: string): FieldValue {
  if (text.trim() === '') return null
  switch (field.type) {
    case 'number':
      return Number(text)
    case 'boolean':
      return text === 'true'
    // The API refuses either one with space around it, which pasting often adds.
    case 'url':
    case 'email':
      return text.trim()
    default:
      return text
  }
}

/** True when the browser holds a half-typed date, which it reports as an empty one. */
export function hasHalfDate(field: Field, controlId: string): boolean {
  const input = field.type === 'date' && document.getElementById(controlId)
  return input instanceof HTMLInputElement && input.validity.badInput
}

/** True for a select value the field no longer offers. What holds one keeps it. */
export function isRetiredOption(field: Field, value: unknown): value is string {
  return field.type === 'select' && typeof value === 'string' && !field.options.includes(value)
}
