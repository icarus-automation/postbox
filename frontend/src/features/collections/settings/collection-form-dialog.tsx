import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useState, type ReactElement } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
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
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { slugify } from '@/features/blog-terms/blog-terms'
import { LIST_ORDER_NAMES, type ListOrder } from '@/features/publishing/publication'
import { errorMessage, hasStatus } from '@/lib/api'
import {
  createCollection,
  refreshCollections,
  renameCollection,
  type Collection,
} from '../collections'

const NAME_MAX_LENGTH = 80
const KEY_MAX_LENGTH = 40
const KEY_TAKEN = 'Another collection already uses this key.'

/** The key the API would accept for this name, or an empty one when nothing is left. */
function keyFromName(name: string): string {
  return slugify(name).slice(0, KEY_MAX_LENGTH).replace(/-+$/, '')
}

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Enter a name.')
    .max(NAME_MAX_LENGTH, `Use ${NAME_MAX_LENGTH} characters or fewer.`),
  key: z
    .string()
    .trim()
    .min(1, 'Enter a key.')
    .max(KEY_MAX_LENGTH, `Use ${KEY_MAX_LENGTH} characters or fewer.`)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and single hyphens.'),
  order: z.custom<ListOrder>(),
})

interface CollectionFormDialogProps {
  /** The one to rename. Without it, the dialog adds a new one. */
  collection?: Collection
  /** The button that opens it. */
  trigger: ReactElement
  /** A new collection was added. */
  onAdded?: (collection: Collection) => void
}

export function CollectionFormDialog({ collection, trigger, onAdded }: CollectionFormDialogProps) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="pe-8 leading-snug wrap-anywhere">
            {collection ? `Rename ${collection.name}` : 'Add collection'}
          </DialogTitle>
          <DialogDescription>
            {collection
              ? 'The key and the address your website reads stay the same.'
              : 'A content type of your own, such as team members or case studies. You add its fields next.'}
          </DialogDescription>
        </DialogHeader>
        <CollectionForm
          collection={collection}
          onSaved={(added) => {
            setOpen(false)
            if (added) onAdded?.(added)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

interface CollectionFormProps {
  collection: Collection | undefined
  onSaved: (added: Collection | null) => void
}

function CollectionForm({ collection, onSaved }: CollectionFormProps) {
  const queryClient = useQueryClient()
  const [failure, setFailure] = useState<string | null>(null)
  const [keyEdited, setKeyEdited] = useState(false)

  const { register, control, handleSubmit, setValue, getValues, setError, formState } = useForm({
    resolver: zodResolver(schema),
    // Not on blur: the error would push the buttons down under a click that is on its way.
    mode: 'onSubmit',
    defaultValues: {
      name: collection?.name ?? '',
      key: collection?.key ?? '',
      order: collection?.order ?? 'newest',
    },
  })
  const { errors, isSubmitting, isSubmitted } = formState

  function generateKey(name: string) {
    setValue('key', keyFromName(name), { shouldValidate: isSubmitted })
  }

  const submit = handleSubmit(async (values) => {
    setFailure(null)
    let added: Collection | null = null
    try {
      if (collection) await renameCollection(collection.id, values.name)
      else added = await createCollection(values)
    } catch (error) {
      if (!collection && hasStatus(error, 409)) {
        setError('key', { message: KEY_TAKEN }, { shouldFocus: true })
      } else {
        setFailure(errorMessage(error, 'Could not save it. Try again.'))
      }
      return
    }
    await refreshCollections(queryClient)
    toast.success(collection ? `Renamed to ${values.name}` : `Added ${values.name}`)
    onSaved(added)
  })

  return (
    <form className="grid gap-6" noValidate onSubmit={(event) => void submit(event)}>
      {failure && <ErrorAlert title="Not saved" message={failure} />}

      <FormField
        id="collection-name"
        label="Name"
        hint={!collection && 'Shown in the sidebar, for example Team.'}
        error={errors.name?.message}
      >
        {(controlProps) => (
          <Input
            type="text"
            autoComplete="off"
            {...controlProps}
            {...register('name', {
              onChange: (event: { target: { value: string } }) => {
                if (!collection && !keyEdited) generateKey(event.target.value)
              },
            })}
          />
        )}
      </FormField>

      {!collection && (
        <>
          <FormField
            id="collection-key"
            label="Key"
            hint="In the address your website reads it from. It cannot be changed later."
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
                    // Clearing the key hands it back to the name.
                    if (!typed) generateKey(getValues('name'))
                  },
                })}
              />
            )}
          </FormField>

          <FormField
            id="collection-order"
            label="Order"
            hint="How your website gets its entries. It cannot be changed later."
          >
            {(controlProps) => (
              <Controller
                control={control}
                name="order"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger ref={field.ref} className="w-full" {...controlProps}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent position="popper">
                      {Object.entries(LIST_ORDER_NAMES).map(([value, name]) => (
                        <SelectItem key={value} value={value}>
                          {name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            )}
          </FormField>
        </>
      )}

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={isSubmitting}>
            Cancel
          </Button>
        </DialogClose>
        <PendingButton type="submit" pending={isSubmitting} pendingLabel="Saving">
          {collection ? 'Rename' : 'Add collection'}
        </PendingButton>
      </DialogFooter>
    </form>
  )
}
