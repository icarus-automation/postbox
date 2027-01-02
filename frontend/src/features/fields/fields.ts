export type FieldType =
  | 'text'
  | 'long_text'
  | 'number'
  | 'select'
  | 'url'
  | 'email'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'image'

/** What a field of a lead and a field of a collection have in common. */
export interface Field {
  id: string
  /** Names the field in the API. It never changes, and neither does the type. */
  key: string
  label: string
  type: FieldType
  /** What a select offers. Empty for every other type. */
  options: string[]
  isRequired: boolean
  position: number
}

/** A number field holds a number, a yes/no field a boolean, and an empty one null. */
export type FieldValue = string | number | boolean | null

export const FIELD_TYPE_NAMES: Record<FieldType, string> = {
  text: 'Text',
  long_text: 'Long text',
  number: 'Number',
  select: 'Select',
  url: 'URL',
  email: 'Email',
  boolean: 'Yes/no',
  date: 'Date',
  datetime: 'Date and time',
  image: 'Image',
}

/** The field that names a lead or an entry, which is the first text field. */
export function titleField<F extends Field>(fields: readonly F[]): F | null {
  return fields.find((field) => field.type === 'text') ?? null
}

/** The API names keys, as in `values.dealSize must be a number`. People know the labels. */
export function withFieldLabels(message: string, fields: readonly Field[]): string {
  return fields.reduce(
    (text, field) => text.replaceAll(`values.${field.key} `, `${field.label} `),
    message,
  )
}
