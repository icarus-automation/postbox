import { useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { FieldForm, type FieldInput } from '@/features/fields/field-form'
import {
  createLeadField,
  LEAD_FIELD_TYPES,
  leadFieldsQuery,
  type LeadField,
} from './lead-fields'

interface AddLeadFieldProps {
  takenKeys: readonly string[]
  onAdded: (field: LeadField) => void
}

export function AddLeadField({ takenKeys, onAdded }: AddLeadFieldProps) {
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)

  async function save({ key, label, type, isRequired, options }: FieldInput) {
    const field = await createLeadField({ key, label, type, isRequired, options })
    queryClient.setQueryData(leadFieldsQuery.queryKey, (fields) =>
      fields ? [...fields, field] : fields,
    )
    setOpen(false)
    onAdded(field)
  }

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
        <FieldForm
          types={LEAD_FIELD_TYPES}
          takenKeys={takenKeys}
          labelHint="Shown on leads, for example Budget."
          required={{
            label: 'Required on new leads',
            hint: 'New leads must include this field. Existing leads are unchanged.',
          }}
          onSave={save}
        />
      </SheetContent>
    </Sheet>
  )
}
