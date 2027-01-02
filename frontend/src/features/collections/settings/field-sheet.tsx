import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { FieldForm, type FieldInput } from '@/features/fields/field-form'
import {
  COLLECTION_FIELD_TYPES,
  createField,
  refreshCollections,
  updateField,
  type Collection,
  type CollectionField,
} from '../collections'

interface FieldSheetProps {
  collection: Collection
  /** The one to edit. Without it, the sheet adds a new one. */
  field?: CollectionField
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Puts focus somewhere once the sheet is closed, because it has no trigger of its own. */
  onFocusReturn: () => void
}

export function FieldSheet({
  collection,
  field,
  open,
  onOpenChange,
  onFocusReturn,
}: FieldSheetProps) {
  const queryClient = useQueryClient()

  async function save(input: FieldInput) {
    if (field) await updateField(collection.id, field.id, input)
    else await createField(collection.id, input)
    await refreshCollections(queryClient)
    toast.success(field ? `Saved ${input.label}` : `Added ${input.label}`)
    onOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        className="w-full! gap-0 sm:max-w-md!"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          onFocusReturn()
        }}
      >
        <SheetHeader className="border-b p-6">
          <SheetTitle className="pe-8 text-base wrap-anywhere">
            {field ? `Edit ${field.label}` : 'Add field'}
          </SheetTitle>
          <SheetDescription>
            {field
              ? `A field of ${collection.name}.`
              : 'The new field is added at the end of the list.'}
          </SheetDescription>
        </SheetHeader>
        <FieldForm
          field={field}
          types={COLLECTION_FIELD_TYPES}
          takenKeys={collection.fields
            .filter(({ id }) => id !== field?.id)
            .map(({ key }) => key)}
          labelHint="Shown on the entry form, for example Job title."
          required={{
            label: 'Required',
            hint: 'Every entry must have a value, drafts included.',
          }}
          unique={{
            label: 'Unique',
            hint: 'No two entries can share a value, archived ones included.',
          }}
          onSave={save}
        />
      </SheetContent>
    </Sheet>
  )
}
