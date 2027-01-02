import { useQueryClient } from '@tanstack/react-query'
import { cn } from 'cn'
import { Pencil, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { toast } from 'sonner'
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'
import { SortableList, SortableTableHead, SortableTableRow } from '@/components/sortable'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHead,
} from '@/components/ui/table'
import { FIELD_TYPE_NAMES } from '@/features/fields/fields'
import { useReorder } from '@/features/publishing/use-reorder'
import { STACKED } from '@/lib/stacked-table'
import {
  collectionsQuery,
  countEntries,
  deleteField,
  refreshCollections,
  reorderFields,
  type Collection,
  type CollectionField,
} from '../collections'
import { refreshEntries } from '../entries'
import { FieldSheet } from './field-sheet'

interface FieldTableProps {
  collection: Collection
  /** Takes focus when a field is deleted, because its row is gone. */
  onFieldGone: () => void
}

/** A collection's fields, to drag into order, edit and delete. */
export function FieldTable({ collection, onFieldGone }: FieldTableProps) {
  const queryClient = useQueryClient()
  const { items, move } = useReorder({
    items: collection.fields,
    queryKey: collectionsQuery.queryKey,
    write: (held, fields) =>
      (held as Collection[]).map((other) =>
        other.id === collection.id ? { ...other, fields } : other,
      ),
    save: (ids) => reorderFields(collection.id, ids),
    refresh: () => refreshCollections(queryClient),
  })

  return (
    <SortableList items={items} nameOf={({ label }) => label} onMove={move}>
      <Table aria-label={`Fields of ${collection.name}`} className={STACKED.table}>
        <TableHeader className={STACKED.header}>
          <TableRow>
            <SortableTableHead />
            <TableHead scope="col">Field</TableHead>
            <TableHead scope="col">Type</TableHead>
            <TableHead scope="col">Required</TableHead>
            <TableHead scope="col">Unique</TableHead>
            <TableHead scope="col">Key</TableHead>
            <TableHead scope="col">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className={STACKED.body}>
          {items.map((field) => (
            <SortableTableRow
              key={field.id}
              id={field.id}
              name={field.label}
              className={STACKED.row}
            >
              <TableRowHead
                className={cn(STACKED.name, 'max-w-72 min-w-28 wrap-anywhere stacked:pe-20')}
              >
                {field.label}
              </TableRowHead>
              <TableCell data-label="Type" className={STACKED.cell}>
                {FIELD_TYPE_NAMES[field.type]}
              </TableCell>
              <TableCell
                data-label="Required"
                className={cn(STACKED.cell, !field.isRequired && 'text-muted-foreground')}
              >
                {field.isRequired ? 'Yes' : 'No'}
              </TableCell>
              <TableCell
                data-label="Unique"
                className={cn(STACKED.cell, !field.isUnique && 'text-muted-foreground')}
              >
                {field.isUnique ? 'Yes' : 'No'}
              </TableCell>
              <TableCell data-label="Key" className={STACKED.cell}>
                <code className="font-mono text-xs text-muted-foreground">{field.key}</code>
              </TableCell>
              <TableCell className={cn(STACKED.actions, 'py-2')}>
                <FieldActions collection={collection} field={field} onFieldGone={onFieldGone} />
              </TableCell>
            </SortableTableRow>
          ))}
        </TableBody>
      </Table>
    </SortableList>
  )
}

interface FieldActionsProps {
  collection: Collection
  field: CollectionField
  onFieldGone: () => void
}

function FieldActions({ collection, field, onFieldGone }: FieldActionsProps) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const editButton = useRef<HTMLButtonElement>(null)
  const deleteButton = useRef<HTMLButtonElement>(null)

  return (
    <div className="flex justify-end gap-1">
      <Button
        ref={editButton}
        variant="ghost"
        size="icon-sm"
        aria-label={`Edit ${field.label}`}
        title="Edit"
        className="text-muted-foreground"
        onClick={() => setEditing(true)}
      >
        <Pencil aria-hidden="true" />
      </Button>
      <Button
        ref={deleteButton}
        variant="ghost"
        size="icon-sm"
        aria-label={`Delete ${field.label}`}
        title="Delete"
        className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive-ink"
        onClick={() => setDeleting(true)}
      >
        <Trash2 aria-hidden="true" />
      </Button>
      <FieldSheet
        collection={collection}
        field={field}
        open={editing}
        onOpenChange={setEditing}
        onFocusReturn={() => editButton.current?.focus()}
      />
      <ConfirmDeleteDialog
        title={`Delete ${field.label}?`}
        description={
          collection.entryCount > 0
            ? `Its value is removed from every entry. This collection has ${countEntries(collection.entryCount)}, archived ones included. This cannot be undone.`
            : 'This cannot be undone.'
        }
        noun="field"
        open={deleting}
        onOpenChange={setDeleting}
        onDelete={async () => {
          await deleteField(collection.id, field.id)
          toast.success(`Deleted ${field.label}`)
          await refreshEntries(queryClient, collection.id)
        }}
        onFocusReturn={() => {
          if (deleteButton.current?.isConnected) deleteButton.current.focus()
          else onFieldGone()
        }}
      />
    </div>
  )
}
