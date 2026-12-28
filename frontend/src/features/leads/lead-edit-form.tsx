import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { cn } from 'cn'
import { useEffect, useId, useState } from 'react'
import { Controller, useForm, type Control, type UseFormRegister } from 'react-hook-form'
import { toast } from 'sonner'
import { ErrorAlert } from '@/components/error-alert'
import { FormField, type ControlProps } from '@/components/form-field'
import { PendingButton } from '@/components/pending-button'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import type { LeadField } from '@/features/lead-fields/lead-fields'
import { errorMessage } from '@/lib/api'
import {
  changedValues,
  formValues,
  valuesSchema,
  withFieldLabels,
  type FormValues,
} from './lead-values-form'
import { isRetiredOption, type Lead } from './leads'
import { saveLeadValues } from './leads-api'

interface LeadEditFormProps {
  lead: Lead
  /** The fields a person may write. */
  fields: readonly LeadField[]
  onClose: () => void
}

export function LeadEditForm({ lead, fields: currentFields, onClose }: LeadEditFormProps) {
  const queryClient = useQueryClient()
  const headingId = useId()
  // What editing started from. The lead or its fields can be read again in the meantime, and
  // that must not change what counts as an edit.
  const [{ fields, before }] = useState({ fields: currentFields, before: lead.values })
  const [failure, setFailure] = useState<string | null>(null)

  const { register, control, handleSubmit, setFocus, setError, formState } = useForm<FormValues>({
    resolver: zodResolver(valuesSchema(fields, before)),
    mode: 'onTouched',
    defaultValues: formValues(fields, before),
  })
  const { errors, isSubmitting } = formState

  const firstKey = fields[0]?.key
  useEffect(() => {
    if (firstKey) setFocus(firstKey)
  }, [firstKey, setFocus])

  const submit = handleSubmit(async (values) => {
    setFailure(null)

    // The browser reports a half-typed date as empty, which would clear the value.
    const halfDate = fields.find((field) => field.type === 'date' && hasBadInput(field))
    if (halfDate) {
      setError(halfDate.key, { message: 'Enter the whole date.' }, { shouldFocus: true })
      return
    }

    const changes = changedValues(fields, values, before)
    if (Object.keys(changes).length === 0) {
      toast('No changes')
      onClose()
      return
    }

    try {
      await saveLeadValues(queryClient, lead.id, changes)
      toast.success('Changes saved')
      onClose()
    } catch (error) {
      const message = errorMessage(error, 'Could not save changes. Try again.')
      setFailure(withFieldLabels(message, fields))
    }
  })

  return (
    <Card>
      <form
        className="contents"
        noValidate
        aria-labelledby={headingId}
        onSubmit={(event) => void submit(event)}
      >
        <CardHeader>
          <CardTitle>
            <h2 id={headingId}>Edit details</h2>
          </CardTitle>
        </CardHeader>

        <CardContent className="grid grid-cols-1 items-start gap-5 md:grid-cols-2">
          {failure && (
            <div className="col-span-full">
              <ErrorAlert title="Changes not saved" message={failure} />
            </div>
          )}

          {fields.map((field) => {
            const value = before[field.key] ?? null
            const retired = isRetiredOption(field, value) ? value : null

            return (
              <FormField
                key={field.id}
                // Long text and links need the whole width.
                className={cn(
                  (field.type === 'long_text' || field.type === 'url') && 'col-span-full',
                )}
                id={controlId(field)}
                label={
                  <>
                    {field.label}{' '}
                    {field.isRequired && (
                      <span className="font-normal text-muted-foreground">(required)</span>
                    )}
                  </>
                }
                hint={retired && `${retired} is no longer an option. Choose another to replace it.`}
                error={errors[field.key]?.message}
              >
                {(controlProps) =>
                  field.type === 'select' ? (
                    <OptionSelect
                      field={field}
                      control={control}
                      controlProps={controlProps}
                      retired={retired}
                      // A required field that holds a value cannot go back to empty.
                      clearable={!(field.isRequired && value !== null)}
                    />
                  ) : (
                    <TextControl field={field} register={register} controlProps={controlProps} />
                  )
                }
              </FormField>
            )
          })}
        </CardContent>

        <CardFooter className="flex-wrap gap-2 border-t">
          <PendingButton type="submit" pending={isSubmitting} pendingLabel="Saving changes">
            {isSubmitting ? 'Saving' : 'Save changes'}
          </PendingButton>
          <Button type="button" variant="outline" disabled={isSubmitting} onClick={onClose}>
            Cancel
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}

function controlId(field: LeadField): string {
  return `lead-value-${field.key}`
}

function hasBadInput(field: LeadField): boolean {
  const input = document.getElementById(controlId(field))
  return input instanceof HTMLInputElement && input.validity.badInput
}

interface TextControlProps {
  field: LeadField
  register: UseFormRegister<FormValues>
  controlProps: ControlProps
}

function TextControl({ field, register, controlProps }: TextControlProps) {
  const props = { ...controlProps, ...register(field.key) }

  switch (field.type) {
    case 'long_text':
      return <Textarea rows={4} {...props} />
    case 'number':
      // A number input hands back an empty value for text it cannot read, which would clear
      // the field without a word. This one keeps the text, so the form can say what is wrong.
      return <Input type="text" inputMode="decimal" {...props} />
    case 'url':
      return <Input type="url" {...props} />
    case 'date':
      return <Input type="date" {...props} />
    default:
      return <Input type="text" {...props} />
  }
}

/** Stands for no value, because an item in this select cannot have an empty one. */
const NOT_SET = '__not_set__'

interface OptionSelectProps {
  field: LeadField
  control: Control<FormValues>
  controlProps: ControlProps
  /** The option the lead holds that the field no longer offers. */
  retired: string | null
  clearable: boolean
}

function OptionSelect({ field, control, controlProps, retired, clearable }: OptionSelectProps) {
  return (
    <Controller
      control={control}
      name={field.key}
      render={({ field: { ref, value, onChange, onBlur } }) => (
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
              // Listed so the control matches the lead. Nobody can pick it again.
              <SelectItem value={retired} disabled>
                {retired} (retired)
              </SelectItem>
            )}
            {field.options.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    />
  )
}
