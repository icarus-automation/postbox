import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { cn } from 'cn'
import { useRef } from 'react'
import { toast } from 'sonner'
import { ConfirmDeleteDialog } from '@/components/confirm-delete-dialog'
import { SortableList, SortableTableHead, SortableTableRow } from '@/components/sortable'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { titleField } from '@/features/fields/fields'
import { PublicationRowMenu } from '@/features/publishing/publication-row-menu'
import { PublicationStatusBadge } from '@/features/publishing/publication-status-badge'
import { usePublicationRow } from '@/features/publishing/use-publication-row'
import { useReorder, writePage } from '@/features/publishing/use-reorder'
import { formatDateTime } from '@/lib/format'
import { STACKED } from '@/lib/stacked-table'
import type { Collection } from './collections'
import {
  deleteEntry,
  entryTitle,
  moveEntry,
  refreshEntries,
  reorderEntries,
  type Entry,
} from './entries'
import { EntryFormDialog } from './entry-form-dialog'

interface EntryTableProps {
  collection: Collection
  entries: readonly Entry[]
  /** The query they came from, which takes the new order after a drag. */
  queryKey: QueryKey
  /** Whether each row has a handle to drag it by. */
  sortable: boolean
  /** Takes focus when a row leaves the list, because its button is gone. Must be stable. */
  onRowGone: () => void
}

/** One row for each entry. A narrow table stacks its cells, and the row opens the dialog. */
export function EntryTable({
  collection,
  entries,
  queryKey,
  sortable,
  onRowGone,
}: EntryTableProps) {
  const queryClient = useQueryClient()
  const { items, move } = useReorder({
    items: entries,
    queryKey,
    write: writePage,
    save: (ids) => reorderEntries(collection.id, ids),
    refresh: () => refreshEntries(queryClient, collection.id),
  })
  const nameOf = (entry: Entry) => entryTitle(entry, collection.fields)

  const table = (
    <Table aria-label={collection.name} className={STACKED.table}>
      <TableHeader className={STACKED.header}>
        <TableRow>
          {sortable && <SortableTableHead />}
          <TableHead scope="col">{titleField(collection.fields)?.label ?? 'Entry'}</TableHead>
          <TableHead scope="col">Status</TableHead>
          <TableHead scope="col">Updated</TableHead>
          <TableHead scope="col">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className={STACKED.body}>
        {items.map((entry) => {
          const cells = <EntryCells collection={collection} entry={entry} onRowGone={onRowGone} />
          return sortable ? (
            <SortableTableRow
              key={entry.id}
              id={entry.id}
              name={nameOf(entry)}
              className={STACKED.row}
            >
              {cells}
            </SortableTableRow>
          ) : (
            <TableRow key={entry.id} className={STACKED.row}>
              {cells}
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )

  return sortable ? (
    <SortableList items={items} nameOf={nameOf} onMove={move}>
      {table}
    </SortableList>
  ) : (
    table
  )
}

interface EntryCellsProps {
  collection: Collection
  entry: Entry
  onRowGone: () => void
}

function EntryCells({ collection, entry, onRowGone }: EntryCellsProps) {
  const queryClient = useQueryClient()
  const menuButton = useRef<HTMLButtonElement>(null)
  const title = entryTitle(entry, collection.fields)
  const refresh = () => refreshEntries(queryClient, collection.id)
  const row = usePublicationRow({
    noun: 'Entry',
    onMove: (move) => moveEntry(collection.id, entry.id, move),
    refresh,
    onRowGone,
  })

  return (
    <>
      {/* The button covers the whole cell, so a click anywhere in it opens the dialog. */}
      <TableCell
        className={cn(
          STACKED.name,
          'group/title relative w-full min-w-56 whitespace-normal stacked:static stacked:pe-10',
        )}
      >
        <button
          type="button"
          className="block w-full text-start outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
          onClick={(event) => row.open('edit', event.currentTarget)}
        >
          <span className="line-clamp-2 leading-6 font-medium wrap-anywhere underline-offset-4 group-hover/title:underline">
            {title}
          </span>
        </button>
        {row.failure && (
          <p role="alert" className="mt-1 text-destructive-ink">
            {row.failure}
          </p>
        )}
      </TableCell>
      <TableCell data-label="Status" className={STACKED.cell}>
        <div>
          <PublicationStatusBadge status={entry.status} />
        </div>
      </TableCell>
      <TableCell
        data-label="Updated"
        className={cn(STACKED.cell, 'text-muted-foreground tabular-nums')}
      >
        {formatDateTime(entry.updatedAt)}
      </TableCell>
      <TableCell className={cn(STACKED.actions, 'py-2 text-end')}>
        <PublicationRowMenu
          name={title}
          status={entry.status}
          buttonRef={menuButton}
          moving={row.moving}
          onMove={(to) => void row.move(to)}
          onEdit={() => row.open('edit', menuButton.current)}
          onDelete={() => row.open('delete', menuButton.current)}
        />
        <EntryFormDialog collection={collection} entry={entry} {...row.dialogProps('edit')} />
        <ConfirmDeleteDialog
          title={`Delete ${title}?`}
          description={
            entry.status === 'published'
              ? 'It comes off your website. This cannot be undone.'
              : 'This cannot be undone.'
          }
          noun="entry"
          onDelete={async () => {
            await deleteEntry(collection.id, entry.id)
            toast.success('Entry deleted')
            await refresh()
          }}
          {...row.dialogProps('delete')}
        />
      </TableCell>
    </>
  )
}
