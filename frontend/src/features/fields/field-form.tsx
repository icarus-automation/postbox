import { zodResolver } from '@hookform/resolvers/zod'
import { ChevronRight } from 'lucide-react'
import { useState, type Ref } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { ErrorAlert } from '@/components/error-alert'
import { FormField } from '@/components/form-field'
import { PendingButton } from '@/components/pending-button'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { SheetClose, SheetFooter } from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { errorMessage } from '@/lib/api'
import {
  fieldSchema,
  isKeyRefused,
  KEY_TAKEN,
  keyFromLabel,
  parseOptions,
  type FieldDraft,
} from './field-rules'
import { FIELD_TYPE_NAMES, type Field, type FieldType } from './fields'

/** What someone asked for, with options only on a select. */
export interface FieldInput {
  key: string
  label: string
  type: FieldType
  isRequired: boolean
  isUnique: boolean
  options?: string[]
}

interface CheckboxCopy {
  label: string
  hint: string
}

interface FieldFormProps {
  /** The field to edit. Without it, the form adds a new one. */
  field?: Field & { isUnique: boolean }
  /** The types on offer for a new field. */
  types: readonly FieldType[]
  takenKeys: readonly string[]
  labelHint: string
  required: CheckboxCopy
  /** Left out where a field cannot be unique. */
  unique?: CheckboxCopy
  /** Saves it, and throws what the API refused. */
  onSave: (input: FieldInput) => Promise<void>
}

/** The form for a field, in the body of a sheet. A saved field keeps its type and its key. */
export function FieldForm({
  field: saved,
  types,
  takenKeys,
  labelHint,
  required,
  unique,
  onSave,
}: FieldFormProps) {
  const [failure, setFailure] = useState<string | null>(null)
  const [keyEdited, setKeyEdited] = useState(false)
  const [advancedOpen, setAdvancedOpen] = useState(false)

  const { register, control, handleSubmit, setValue, getValues, setError, formState } =
    useForm<FieldDraft>({
      resolver: zodResolver(fieldSchema(takenKeys)),
      // Not on blur: the error would push the buttons down under a click that is on its way.
      mode: 'onSubmit',
      defaultValues: {
        label: saved?.label ?? '',
        type: saved?.type ?? 'text',
        options: saved?.options.join('\n') ?? '',
        isRequired: saved?.isRequired ?? false,
        isUnique: saved?.isUnique ?? false,
        key: saved?.key ?? '',
      },
    })
  const { errors, isSubmitting, isSubmitted } = formState
  const type = useWatch({ control, name: 'type' })

  const submit = handleSubmit(
    async ({ options, ...draft }) => {
      setFailure(null)
      try {
        await onSave({
          ...draft,
          ...(draft.type === 'select' && { options: parseOptions(options) }),
        })
      } catch (error) {
        if (!saved && isKeyRefused(error)) {
          setAdvancedOpen(true)
          setError('key', { message: KEY_TAKEN }, { shouldFocus: true })
          return
        }
        setFailure(
          errorMessage(error, `Could not ${saved ? 'save' : 'add'} this field. Try again.`),
        )
      }
    },
    (problems) => {
      // A problem nobody can see would look like a button that does nothing.
      if (problems.key) setAdvancedOpen(true)
    },
  )

  function generateKey(label: string) {
    setValue('key', keyFromLabel(label), { shouldValidate: isSubmitted })
  }

  return (
    <form
      className="flex min-h-0 flex-1 flex-col"
      noValidate
      onSubmit={(event) => void submit(event)}
    >
      <div className="grid flex-1 grid-cols-1 content-start gap-5 overflow-y-auto p-6">
        {failure && (
          <ErrorAlert title={saved ? 'Field not saved' : 'Field not added'} message={failure} />
        )}

        <FormField id="field-label" label="Label" hint={labelHint} error={errors.label?.message}>
          {(controlProps) => (
            <Input
              type="text"
              autoComplete="off"
              {...controlProps}
              {...register('label', {
                onChange: (event: { target: { value: string } }) => {
                  if (!saved && !keyEdited) generateKey(event.target.value)
                },
              })}
            />
          )}
        </FormField>

        <FormField
          id="field-type"
          label="Type"
          hint={saved && 'The type cannot change. Add another field to use a different one.'}
        >
          {(controlProps) => (
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={saved !== undefined}
                >
                  <SelectTrigger ref={field.ref} className="w-full" {...controlProps}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    {types.map((value) => (
                      <SelectItem key={value} value={value}>
                        {FIELD_TYPE_NAMES[value]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          )}
        </FormField>

        {type === 'select' && (
          <FormField
            id="field-options"
            label="Options"
            hint="One option per line. Values must match an option exactly, including capitalization."
            error={errors.options?.message}
          >
            {(controlProps) => <Textarea rows={4} {...controlProps} {...register('options')} />}
          </FormField>
        )}

        <Controller
          control={control}
          name="isRequired"
          render={({ field: { ref, value, onChange } }) => (
            <CheckboxField
              id="field-required"
              {...required}
              ref={ref}
              checked={value}
              onCheckedChange={onChange}
            />
          )}
        />
        {unique && (
          <Controller
            control={control}
            name="isUnique"
            render={({ field: { ref, value, onChange } }) => (
              <CheckboxField
                id="field-unique"
                {...unique}
                ref={ref}
                checked={value}
                onCheckedChange={onChange}
              />
            )}
          />
        )}

        {saved ? (
          <p className="text-sm text-muted-foreground">
            Key: <code className="font-mono text-xs text-foreground">{saved.key}</code>
          </p>
        ) : (
          <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
            <CollapsibleTrigger asChild>
              <Button type="button" variant="ghost" size="sm" className="group/advanced -ms-2">
                <ChevronRight
                  aria-hidden="true"
                  className="transition-transform group-data-[state=open]/advanced:rotate-90 motion-reduce:transition-none"
                />
                Advanced
              </Button>
            </CollapsibleTrigger>
            {/* Stays mounted while closed, so an error in it can take focus once it opens. */}
            <CollapsibleContent forceMount className="pt-2 data-closed:hidden">
              <FormField
                id="field-key"
                label="Key"
                hint="API name for this field, generated from the label. It cannot be changed later."
                error={errors.key?.message}
              >
                {(controlProps) => (
                  <Input
                    type="text"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="font-mono"
                    {...controlProps}
                    {...register('key', {
                      onChange: (event: { target: { value: string } }) => {
                        const typed = event.target.value !== ''
                        setKeyEdited(typed)
                        // Clearing the key hands it back to the label.
                        if (!typed) generateKey(getValues('label'))
                      },
                    })}
                  />
                )}
              </FormField>
            </CollapsibleContent>
          </Collapsible>
        )}
      </div>

      <SheetFooter className="flex-row justify-end border-t px-6 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <SheetClose asChild>
          <Button type="button" variant="outline" disabled={isSubmitting}>
            Cancel
          </Button>
        </SheetClose>
        <PendingButton
          type="submit"
          pending={isSubmitting}
          pendingLabel={saved ? 'Saving field' : 'Adding field'}
        >
          {saved ? 'Save field' : isSubmitting ? 'Adding' : 'Add field'}
        </PendingButton>
      </SheetFooter>
    </form>
  )
}

interface CheckboxFieldProps extends CheckboxCopy {
  id: string
  ref: Ref<HTMLButtonElement>
  checked: boolean
  onCheckedChange: (checked: boolean) => void
}

function CheckboxField({ id, label, hint, ref, checked, onCheckedChange }: CheckboxFieldProps) {
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center gap-2">
        <Checkbox
          ref={ref}
          id={id}
          aria-describedby={`${id}-hint`}
          checked={checked}
          onCheckedChange={(next) => onCheckedChange(next === true)}
        />
        <Label htmlFor={id}>{label}</Label>
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        {hint}
      </p>
    </div>
  )
}
