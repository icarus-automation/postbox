import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type Modifier,
  type UniqueIdentifier,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { cn } from 'cn'
import { GripVertical } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { TableCell, TableHead, TableRow } from '@/components/ui/table'

/** Items only move up and down. */
const vertically: Modifier = ({ transform }) => ({ ...transform, x: 0 })

interface SortableListProps<T extends { id: string }> {
  items: readonly T[]
  /** What a screen reader calls an item during a drag. */
  nameOf: (item: T) => string
  /** An item was dropped at another place, counted from 0. */
  onMove: (id: string, to: number) => void
  /** The items, each one on `useSortable`. In a table, this goes around the whole table. */
  children: ReactNode
}

/** A list to put in order by dragging, with the pointer or the keyboard. */
export function SortableList<T extends { id: string }>({
  items,
  nameOf,
  onMove,
  children,
}: SortableListProps<T>) {
  const sensors = useSensors(
    // A little travel first, so a click on the handle is not a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      modifiers={[vertically]}
      accessibility={{ announcements: announcementsFor(items, nameOf) }}
      onDragEnd={({ active, over }) => {
        if (!over || active.id === over.id) return
        onMove(
          String(active.id),
          items.findIndex((item) => item.id === over.id),
        )
      }}
    >
      <SortableContext items={[...items]} strategy={verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  )
}

/** What a screen reader hears during a drag. The library's own words would read out the ids. */
function announcementsFor<T extends { id: string }>(
  items: readonly T[],
  nameOf: (item: T) => string,
): Announcements {
  const name = (id: UniqueIdentifier) => {
    const item = items.find((other) => other.id === id)
    return item ? nameOf(item) : 'Item'
  }
  const place = (id: UniqueIdentifier) =>
    `${items.findIndex((item) => item.id === id) + 1} of ${items.length}`

  return {
    onDragStart: ({ active }) => `Picked up ${name(active.id)}, at ${place(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${name(active.id)} moved to ${place(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? `${name(active.id)} dropped at ${place(over.id)}.` : `${name(active.id)} dropped.`,
    onDragCancel: ({ active }) => `${name(active.id)} stays at ${place(active.id)}.`,
  }
}

interface DragHandleProps extends ComponentProps<typeof Button> {
  /** What it drags, such as "Dana Reyes". */
  name: string
}

/** The button that drags an item. Spread the item's `attributes` and `listeners` onto it. */
export function DragHandle({ name, className, ...props }: DragHandleProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      title="Drag to move"
      {...props}
      aria-label={`Drag ${name}`}
      className={cn(
        'cursor-grab touch-none text-muted-foreground active:cursor-grabbing',
        className,
      )}
    >
      <GripVertical aria-hidden="true" />
    </Button>
  )
}

/** Heads the column of handles. */
export function SortableTableHead() {
  return (
    <TableHead scope="col" className="w-10 pe-0">
      <span className="sr-only">Order</span>
    </TableHead>
  )
}

interface SortableTableRowProps {
  id: string
  name: string
  className?: string
  /** The cells after the handle. */
  children: ReactNode
}

/** A table row with a handle in front. Where the table stacks, the handle stays at its side. */
export function SortableTableRow({ id, name, className, children }: SortableTableRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id })

  return (
    <TableRow
      ref={setNodeRef}
      style={{
        transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined,
        transition,
      }}
      className={cn(
        className,
        'stacked:ps-12',
        isDragging && 'relative z-10 bg-card shadow-lg hover:bg-card',
      )}
    >
      <TableCell className="w-10 py-2 pe-0 stacked:absolute stacked:top-2.5 stacked:left-2 stacked:w-auto stacked:p-0">
        <DragHandle ref={setActivatorNodeRef} name={name} {...attributes} {...listeners} />
      </TableCell>
      {children}
    </TableRow>
  )
}
