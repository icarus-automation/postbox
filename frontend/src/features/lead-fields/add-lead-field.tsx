import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronRight, Plus } from 'lucide-react'
import { useState } from 'react'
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
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { Textarea } from '@/components/ui/textarea'
import { errorMessage, hasStatus } from '@/lib/api'
import {
  CUSTOM_FIELD_TYPES,
  KEY_TAKEN,
  keyFromLabel,
  newLeadFieldSchema,
  parseOptions,
  type LeadFieldDraft,
} from './lead-field-rules'
import {
  createLeadField,
  LEAD_FIELD_TYPE_NAMES,
  leadFieldsQuery,
  type LeadField,
} from './lead-fields'

const NEW_FIELD: LeadFieldDraft = {
  label: '',
  type: 'text',
  options: '',
  isRequired: false,
  key: '',
}

interface AddLeadFieldProps {
  takenKeys: readonly string[]
  onAdded: (field: LeadField) => void
}

export function AddLeadField({ takenKeys, onAdded }: AddLeadFieldProps) {
  const [open, setOpen] = useState(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button>
          <Plus aria-hidden="true" />
          Add field
        </Button>
      </SheetTrigger>
      <SheetContent className="w-full! gap-0 sm:max-w-md!">
        <SheetHeader className="border-b p-6">
          <SheetTitle className="text-base">Add field</SheetTitle>
          <SheetDescription>The new field is added at the end of the list.</SheetDescription>
        </SheetHeader>
        <AddLeadFieldForm
          takenKeys={takenKeys}
          onAdded={(field) => {
            setOpen(false)
            onAdded(field)
          }}
        />
      </SheetContent>
    </Sheet>
  )
}

function AddLeadFieldForm({ takenKeys, onAdded }: AddLeadFieldProps) {
  const queryClient = useQueryClient()
  const [failure, setFailure] = useState<string | null>(null)
  const [keyEdited, setKeyEdited] = useState(false)
  const [advancedOpen, setAdvancedOpen] = useState(false)

  const { register, control, handleSubmit, setValue, getValues, setError, formState } = useForm({
    resolver: zodResolver(newLeadFieldSchema(takenKeys)),
    // Not on blur: the error would push the buttons down under a click that is on its way.
    mode: 'onSubmit',
    defaultValues: NEW_FIELD,
  })
  const { errors, isSubmitting, isSubmitted } = formState
  const type = useWatch({ control, name: 'type' })

  const submit = handleSubmit(
    async (draft) => {
      setFailure(null)
      try {
        const field = await createLeadField({
          key: draft.key,
          label: draft.label,
          type: draft.type,
          isRequired: draft.isRequired,
          ...(draft.type === 'select' && { options: parseOptions(draft.options) }),
        })
        queryClient.setQueryData(leadFieldsQuery.queryKey, (fields) =>
          fields ? [...fields, field] : fields,
        )
        onAdded(field)
      } catch (error) {
        if (hasStatus(error, 409)) {
          setAdvancedOpen(true)
          setError('key', { message: KEY_TAKEN }, { shouldFocus: true })
          return
        }
        setFailure(errorMessage(error, 'Could not add this field. Try again.'))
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
        {failure && <ErrorAlert title="Field not added" message={failure} />}

        <FormField
          id="lead-field-label"
          label="Label"
          hint="Shown on leads, for example Budget."
          error={errors.label?.message}
        >
          {(controlProps) => (
            <Input
              type="text"
              autoComplete="off"
              {...controlProps}
              {...register('label', {
                onChange: (event: { target: { value: string } }) => {
                  if (!keyEdited) generateKey(event.target.value)
                },
              })}
            />
          )}
        </FormField>

        <FormField id="lead-field-type" label="Type">
          {(controlProps) => (
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger ref={field.ref} className="w-full" {...controlProps}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    {CUSTOM_FIELD_TYPES.map((value) => (
                      <SelectItem key={value} value={value}>
                        {LEAD_FIELD_TYPE_NAMES[value]}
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
            id="lead-field-options"
            label="Options"
            hint="One option per line. Values must match an option exactly, including capitalization."
            error={errors.options?.message}
          >
            {(controlProps) => <Textarea rows={4} {...controlProps} {...register('options')} />}
          </FormField>
        )}

        <div className="grid gap-1.5">
          <div className="flex items-center gap-2">
            <Controller
              control={control}
              name="isRequired"
              render={({ field }) => (
                <Checkbox
                  ref={field.ref}
                  id="lead-field-required"
                  aria-describedby="lead-field-required-hint"
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                />
              )}
            />
            <Label htmlFor="lead-field-required">Required on new leads</Label>
          </div>
          <p id="lead-field-required-hint" className="text-xs text-muted-foreground">
            New leads must include this field. Existing leads are unchanged.
          </p>
        </div>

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
              id="lead-field-key"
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
      </div>

      <SheetFooter className="flex-row justify-end border-t px-6 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <SheetClose asChild>
          <Button type="button" variant="outline" disabled={isSubmitting}>
            Cancel
          </Button>
        </SheetClose>
        <PendingButton type="submit" pending={isSubmitting} pendingLabel="Adding field">
          {isSubmitting ? 'Adding' : 'Add field'}
        </PendingButton>
      </SheetFooter>
    </form>
  )
}
