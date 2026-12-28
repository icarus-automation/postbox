import { Columns3 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import type { LeadField } from '@/features/lead-fields/lead-fields'
import { setLeadColumns, useLeadColumns } from './lead-columns'
import { defaultColumnKeys } from './leads'

interface ColumnPickerProps {
  /** The fields this view can show. */
  fields: readonly LeadField[]
  /** The column that links into the lead. It always shows, so it is not a choice. */
  nameField: LeadField | null
}

export function ColumnPicker({ fields, nameField }: ColumnPickerProps) {
  const picks = useLeadColumns()
  const shown = picks ?? defaultColumnKeys(fields)
  const choices = fields.filter((field) => field !== nameField)

  if (choices.length === 0) return null

  function toggle(key: string, show: boolean) {
    // Works on every pick and not only the ones on screen. A column this view leaves out,
    // such as an agent's reason in Inbound, is still picked for the views that have it.
    const others = shown.filter((other) => other !== key && other !== nameField?.key)
    setLeadColumns(show ? [...others, key] : others)
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" title="Columns">
          <Columns3 aria-hidden="true" />
          {/* Beside the filters there is room for the icon alone until `lg`. */}
          <span className="max-lg:sr-only">Columns</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label="Columns"
        className="max-h-(--radix-popover-content-available-height) w-60 gap-0 overflow-y-auto p-0"
      >
        <p className="border-b px-4 py-3 text-xs text-muted-foreground">
          Choose columns for this table.
        </p>
        <fieldset className="grid gap-0.5 p-2">
          <legend className="sr-only">Fields to show in the table</legend>
          {choices.map((field) => (
            <div
              key={field.id}
              className="flex items-center gap-2.5 rounded-md px-2 transition-colors hover:bg-muted"
            >
              <Checkbox
                id={`lead-column-${field.key}`}
                checked={shown.includes(field.key)}
                onCheckedChange={(checked) => toggle(field.key, checked === true)}
              />
              <Label htmlFor={`lead-column-${field.key}`} className="flex-1 py-2 font-normal">
                {field.label}
              </Label>
            </div>
          ))}
        </fieldset>
        {picks !== null && (
          <div className="border-t p-2">
            <Button
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => setLeadColumns(null)}
            >
              Reset columns
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}
