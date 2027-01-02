import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { ErrorAlert } from '@/components/error-alert'
import { FormField } from '@/components/form-field'
import { PendingButton } from '@/components/pending-button'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import { ImageSlot } from '@/features/blog/editor/image-slot'
import { storeWithAlt } from '@/features/blog/media'
import { unsavedAlt } from '@/features/blog/post-document'
import { OptionSelect, TextControl } from '@/features/fields/field-controls'
import { hasHalfDate, isRetiredOption } from '@/features/fields/field-values'
import { statusNote } from '@/features/publishing/publication'
import { PublishedField } from '@/features/publishing/published-field'
import { ApiError, shownError } from '@/lib/api'
import type { Collection, CollectionField } from './collections'
import { createEntry, entryTitle, refreshEntries, saveEntry, type Entry } from './entries'
import {
  changedValues,
  controlValues,
  entrySchema,
  isImage,
  readRefusal,
  type ControlValue,
  type EntryForm as EntryFormValues,
} from './entry-form-values'

interface EntryFormDialogProps {
  collection: Collection
  /** The one to edit. Without it, the dialog adds a new one. */
  entry?: Entry
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Puts focus somewhere once the dialog is closed, because it has no trigger of its own. */
  onFocusReturn: () => void
}

export function EntryFormDialog({
  collection,
  entry,
  open,
  onOpenChange,
  onFocusReturn,
}: EntryFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          onFocusReturn()
        }}
      >
        <DialogHeader>
          <DialogTitle className="pe-8 leading-snug wrap-anywhere">
            {entry ? `Edit ${entryTitle(entry, collection.fields)}` : 'New entry'}
          </DialogTitle>
          <DialogDescription>
            {entry ? statusNote(entry.status) : `Adds an entry to ${collection.name}.`}
          </DialogDescription>
        </DialogHeader>
        <EntryForm collection={collection} entry={entry} onSaved={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

interface EntryFormProps {
  collection: Collection
  entry: Entry | undefined
  onSaved: () => void
}

function EntryForm({ collection, entry, onSaved }: EntryFormProps) {
  const queryClient = useQueryClient()
  // What editing started from. Either can be read again in the meantime, and that must not
  // change what counts as an edit.
  const [{ fields, held }] = useState({ fields: collection.fields, held: entry?.values ?? {} })
  const [failure, setFailure] = useState<string | null>(null)
  const [uploads, setUploads] = useState(0)

  const { register, control, handleSubmit, setError, setValue, formState } =
    useForm<EntryFormValues>({
      resolver: zodResolver(entrySchema(fields)),
      // Not on blur: the error would push the buttons down under a click that is on its way.
      mode: 'onSubmit',
      defaultValues: {
        values: controlValues(fields, held),
        isPublished: entry?.status === 'published',
      },
    })
  const { errors, isSubmitting, dirtyFields } = formState

  /** Stores the alt text someone typed, and hands back the images that have it. */
  async function storeAltEdits(values: Record<string, ControlValue>) {
    const ready = { ...values }
    for (const [key, image] of Object.entries(values)) {
      const alt = isImage(image) ? unsavedAlt(image) : null
      if (!isImage(image) || alt === null) continue
      const stored = await storeWithAlt(image, alt)
      ready[key] = stored
      // Kept in the form, so a second try does not store it again.
      setValue(`values.${key}`, stored)
    }
    return ready
  }

  const submit = handleSubmit(async ({ values, isPublished }) => {
    setFailure(null)

    // The browser reports a half-typed date as empty, which would save no date at all.
    const halfDate = fields.find((field) => hasHalfDate(field, controlId(field)))
    if (halfDate) {
      setError(
        `values.${halfDate.key}`,
        { message: 'Enter the whole date.' },
        { shouldFocus: true },
      )
      return
    }

    try {
      const body = {
        values: changedValues(fields, await storeAltEdits(values), held),
        // Only when someone moved the switch. It may have been published or archived since.
        ...(dirtyFields.isPublished && { isPublished }),
      }
      if (entry) await saveEntry(collection.id, entry.id, body)
      else await createEntry(collection.id, body)
    } catch (error) {
      if (!(error instanceof ApiError)) {
        setFailure(shownError(error, 'Could not save it. Try again.'))
        return
      }
      const refusal = readRefusal(error, fields)
      let shouldFocus = true
      for (const [key, message] of refusal.fields) {
        setError(`values.${key}`, { message }, { shouldFocus })
        shouldFocus = false
      }
      setFailure(refusal.other)
      return
    }

    if (dirtyFields.isPublished) {
      toast.success(isPublished ? 'Entry published' : 'Entry unpublished')
    } else {
      toast.success(entry ? 'Entry saved' : 'Entry saved as a draft')
    }
    await refreshEntries(queryClient, collection.id)
    onSaved()
  })

  function errorFor(field: CollectionField): string | undefined {
    const message = errors.values?.[field.key]?.message
    return typeof message === 'string' ? message : undefined
  }

  function controlFor(field: CollectionField) {
    const id = controlId(field)
    const name = `values.${field.key}` as const
    const error = errorFor(field)
    const value = held[field.key] ?? null
    const retired = isRetiredOption(field, value) ? value : null

    if (field.type === 'boolean') {
      return (
        <Field key={field.id} orientation="horizontal" data-invalid={Boolean(error)}>
          <FieldLabel htmlFor={id}>{field.label}</FieldLabel>
          <Controller
            control={control}
            name={name}
            render={({ field: { ref, value: on, onChange, onBlur } }) => (
              <Switch
                ref={ref}
                id={id}
                checked={on === true}
                onCheckedChange={onChange}
                onBlur={onBlur}
              />
            )}
          />
          {error && <FieldError>{error}</FieldError>}
        </Field>
      )
    }

    if (field.type === 'image') {
      return (
        <Controller
          key={field.id}
          control={control}
          name={name}
          render={({ field: { value: image, onChange } }) => (
            <div role="group" aria-labelledby={id} className="grid grid-cols-1 gap-1.5">
              <p id={id} className="flex items-baseline justify-between gap-2 text-sm font-medium">
                {field.label}
                {!field.isRequired && <Optional />}
              </p>
              <ImageSlot
                image={isImage(image) ? image : null}
                label={field.label}
                onImageChange={onChange}
                onAltChange={(altDraft) => {
                  if (isImage(image)) onChange({ ...image, altDraft })
                }}
                onBusyChange={(busy) => setUploads((count) => count + (busy ? 1 : -1))}
              />
              {error && <FieldError>{error}</FieldError>}
            </div>
          )}
        />
      )
    }

    return (
      <FormField
        key={field.id}
        id={id}
        label={field.label}
        aside={!field.isRequired && <Optional />}
        hint={retired && `${retired} is no longer an option. Choose another to replace it.`}
        error={error}
      >
        {(controlProps) =>
          field.type === 'select' ? (
            <Controller
              control={control}
              name={name}
              render={({ field: { ref, value: picked, onChange, onBlur } }) => (
                <OptionSelect
                  field={field}
                  controlProps={controlProps}
                  ref={ref}
                  value={typeof picked === 'string' ? picked : ''}
                  onChange={onChange}
                  onBlur={onBlur}
                  retired={retired}
                  clearable={!field.isRequired}
                />
              )}
            />
          ) : (
            <TextControl type={field.type} {...controlProps} {...register(name)} />
          )
        }
      </FormField>
    )
  }

  return (
    <form className="grid grid-cols-1 gap-5" noValidate onSubmit={(event) => void submit(event)}>
      {failure && <ErrorAlert title="Not saved" message={failure} />}

      {fields.map(controlFor)}

      {entry?.status !== 'archived' && (
        <Controller
          control={control}
          name="isPublished"
          render={({ field: { ref, value, onChange, onBlur } }) => (
            <PublishedField
              isLive={entry?.status === 'published'}
              ref={ref}
              checked={value}
              onCheckedChange={onChange}
              onBlur={onBlur}
            />
          )}
        />
      )}

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={isSubmitting}>
            Cancel
          </Button>
        </DialogClose>
        <PendingButton
          type="submit"
          pending={isSubmitting}
          pendingLabel="Saving"
          // The image on its way would not be in what it saves.
          disabled={uploads > 0}
        >
          {entry ? 'Save' : 'Add entry'}
        </PendingButton>
      </DialogFooter>
    </form>
  )
}

function Optional() {
  return <span className="text-xs font-normal text-muted-foreground">Optional</span>
}

function controlId(field: CollectionField): string {
  return `entry-value-${field.key}`
}
