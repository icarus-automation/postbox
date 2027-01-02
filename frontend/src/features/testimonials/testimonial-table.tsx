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
import { PublicationRowMenu } from '@/features/publishing/publication-row-menu'
import { PublicationStatusBadge } from '@/features/publishing/publication-status-badge'
import { usePublicationRow } from '@/features/publishing/use-publication-row'
import { useReorder, writePage } from '@/features/publishing/use-reorder'
import { formatDateTime } from '@/lib/format'
import { STACKED } from '@/lib/stacked-table'
import { TestimonialFormDialog } from './testimonial-form-dialog'
import type { Testimonial } from './testimonials'
import {
  deleteTestimonial,
  moveTestimonial,
  refreshTestimonials,
  reorderTestimonials,
} from './testimonials-api'

interface TestimonialTableProps {
  testimonials: readonly Testimonial[]
  /** The query they came from, which takes the new order after a drag. */
  queryKey: QueryKey
  /** Whether each row has a handle to drag it by. */
  sortable: boolean
  /** Takes focus when a row leaves the list, because its button is gone. Must be stable. */
  onRowGone: () => void
}

/** One row for each testimonial. A narrow table stacks its cells, and the row opens the dialog. */
export function TestimonialTable({
  testimonials,
  queryKey,
  sortable,
  onRowGone,
}: TestimonialTableProps) {
  const queryClient = useQueryClient()
  const { items, move } = useReorder({
    items: testimonials,
    queryKey,
    write: writePage,
    save: reorderTestimonials,
    refresh: () => refreshTestimonials(queryClient),
  })

  const table = (
    <Table aria-label="Testimonials" className={STACKED.table}>
      <TableHeader className={STACKED.header}>
        <TableRow>
          {sortable && <SortableTableHead />}
          <TableHead scope="col">Quote</TableHead>
          <TableHead scope="col">Name</TableHead>
          <TableHead scope="col">Status</TableHead>
          <TableHead scope="col">Updated</TableHead>
          <TableHead scope="col">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className={STACKED.body}>
        {items.map((testimonial) =>
          sortable ? (
            <SortableTableRow
              key={testimonial.id}
              id={testimonial.id}
              name={testimonial.name}
              className={STACKED.row}
            >
              <TestimonialCells testimonial={testimonial} onRowGone={onRowGone} />
            </SortableTableRow>
          ) : (
            <TableRow key={testimonial.id} className={STACKED.row}>
              <TestimonialCells testimonial={testimonial} onRowGone={onRowGone} />
            </TableRow>
          ),
        )}
      </TableBody>
    </Table>
  )

  return sortable ? (
    <SortableList items={items} nameOf={({ name }) => name} onMove={move}>
      {table}
    </SortableList>
  ) : (
    table
  )
}

interface TestimonialCellsProps {
  testimonial: Testimonial
  onRowGone: () => void
}

function TestimonialCells({ testimonial, onRowGone }: TestimonialCellsProps) {
  const queryClient = useQueryClient()
  const menuButton = useRef<HTMLButtonElement>(null)
  const row = usePublicationRow({
    noun: 'Testimonial',
    onMove: (move) => moveTestimonial(testimonial.id, move),
    refresh: () => refreshTestimonials(queryClient),
    onRowGone,
  })

  return (
    <>
      {/* The button covers the whole cell, so a click anywhere in it opens the dialog. */}
      <TableCell
        className={cn(
          STACKED.name,
          'group/quote relative max-w-md min-w-56 whitespace-normal stacked:static stacked:pe-10',
        )}
      >
        <button
          type="button"
          className="block w-full text-start outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
          onClick={(event) => row.open('edit', event.currentTarget)}
        >
          <span className="line-clamp-2 leading-6 font-medium wrap-anywhere underline-offset-4 group-hover/quote:underline">
            {testimonial.quote}
          </span>
        </button>
        {row.failure && (
          <p role="alert" className="mt-1 text-destructive-ink">
            {row.failure}
          </p>
        )}
      </TableCell>
      <TableCell
        data-label="Name"
        className={cn(STACKED.cell, 'max-w-56 wrap-anywhere whitespace-normal')}
      >
        <div>
          {testimonial.name}
          {testimonial.affiliation && (
            <p className="mt-0.5 text-xs text-muted-foreground">{testimonial.affiliation}</p>
          )}
        </div>
      </TableCell>
      <TableCell data-label="Status" className={STACKED.cell}>
        <div>
          <PublicationStatusBadge status={testimonial.status} />
        </div>
      </TableCell>
      <TableCell
        data-label="Updated"
        className={cn(STACKED.cell, 'text-muted-foreground tabular-nums')}
      >
        {formatDateTime(testimonial.updatedAt)}
      </TableCell>
      <TableCell className={cn(STACKED.actions, 'py-2 text-end')}>
        <PublicationRowMenu
          name={testimonial.name}
          status={testimonial.status}
          buttonRef={menuButton}
          moving={row.moving}
          onMove={(to) => void row.move(to)}
          onEdit={() => row.open('edit', menuButton.current)}
          onDelete={() => row.open('delete', menuButton.current)}
        />
        <TestimonialFormDialog testimonial={testimonial} {...row.dialogProps('edit')} />
        <ConfirmDeleteDialog
          title={`Delete the testimonial from ${testimonial.name}?`}
          description={
            testimonial.status === 'published'
              ? 'It comes off your website. This cannot be undone.'
              : 'This cannot be undone.'
          }
          noun="testimonial"
          onDelete={async () => {
            await deleteTestimonial(testimonial.id)
            toast.success('Testimonial deleted')
            await refreshTestimonials(queryClient)
          }}
          {...row.dialogProps('delete')}
        />
      </TableCell>
    </>
  )
}
