import type { Ref } from 'react'
import type { UseFormRegisterReturn } from 'react-hook-form'
import type { ControlProps } from '@/components/form-field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import type { Field, FieldType } from './fields'

interface TextControlProps extends ControlProps, UseFormRegisterReturn {
  type: FieldType
}

/** The box for every type of value that someone types. */
export function TextControl({ type, ...props }: TextControlProps) {
  switch (type) {
    case 'long_text':
      return <Textarea rows={4} {...props} />
    case 'number':
      // A number input hands back an empty value for text it cannot read, which would clear
      // the field without a word. This one keeps the text, so the form can say what is wrong.
      return <Input type="text" inputMode="decimal" {...props} />
    case 'url':
      return <Input type="url" {...props} />
    case 'email':
      return <Input type="email" autoComplete="off" {...props} />
    case 'date':
      return <Input type="date" {...props} />
    default:
      return <Input type="text" {...props} />
  }
}

/** Stands for no value, because an item in this select cannot have an empty one. */
const NOT_SET = '__not_set__'

const YES_NO = [
  { value: 'true', name: 'Yes' },
  { value: 'false', name: 'No' },
]

interface OptionSelectProps {
  /** A select field, or a yes/no one where nobody has to answer. */
  field: Field
  controlProps: ControlProps
  ref: Ref<HTMLButtonElement>
  /** Empty for no value. */
  value: string
  onChange: (value: string) => void
  onBlur: () => void
  /** The option that is held now and that the field no longer offers. */
  retired: string | null
  clearable: boolean
}

export function OptionSelect({
  field,
  controlProps,
  ref,
  value,
  onChange,
  onBlur,
  retired,
  clearable,
}: OptionSelectProps) {
  const options =
    field.type === 'boolean'
      ? YES_NO
      : field.options.map((option) => ({ value: option, name: option }))

  return (
    <Select
      value={value}
      onValueChange={(next) => onChange(next === NOT_SET ? '' : next)}
      onOpenChange={(open) => {
        if (!open) onBlur()
      }}
    >
      <SelectTrigger ref={ref} className="w-full" {...controlProps}>
        <SelectValue placeholder="Not set" />
      </SelectTrigger>
      <SelectContent position="popper">
        {clearable && <SelectItem value={NOT_SET}>Not set</SelectItem>}
        {retired !== null && (
          // Listed so the control matches what is held. Nobody can pick it again.
          <SelectItem value={retired} disabled>
            {retired} (retired)
          </SelectItem>
        )}
        {options.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
