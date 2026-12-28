import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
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
import { ArrowDown, ArrowUp, GripVertical, Trash2 } from 'lucide-react'
import { memo, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { blankBlock, savedAnchor } from '../post-document'
import { insertBlock, moveBlock, refusedAnchor, removeBlock, type PostDraft } from '../post-draft'
import { MAX_BLOCKS, type Block, type BlockKind } from '../posts'
import { BlockFields, type Edit, type PostHistory } from './block-fields'
import { BLOCK_KINDS } from './block-kinds'
import { InsertBlock } from './insert-block'

/** Blocks only move up and down. */
const vertically: Modifier = ({ transform }) => ({ ...transform, x: 0 })

interface BlockListProps {
  draft: PostDraft
  edit: Edit
  history: PostHistory
}

/** The post's blocks, to write in, put in order, add between and take out. */
export function BlockList({ draft, edit, history }: BlockListProps) {
  const { blocks } = draft.content
  const [freshId, setFreshId] = useState<string | null>(null)
  const sensors = useSensors(
    // A little travel first, so a click on the handle is not a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )
  const list = useRef<HTMLElement>(null)
  const full = blocks.length >= MAX_BLOCKS

  function insert(kind: BlockKind, index: number) {
    const block = blankBlock(kind)
    setFreshId(block.id)
    edit(insertBlock(block, index))
  }

  function remove(id: string) {
    edit(removeBlock(id))
    // The button that had focus goes with the block. This keeps the keyboard near its place.
    list.current?.focus({ preventScroll: true })
  }

  function drop({ active, over }: DragEndEvent) {
    if (!over) return
    const to = blocks.findIndex((block) => block.id === over.id)
    edit(moveBlock(String(active.id), to))
  }

  return (
    <section ref={list} aria-label="Blocks" tabIndex={-1} className="grid grid-cols-1 outline-none">
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        modifiers={[vertically]}
        accessibility={{ announcements: announcementsFor(blocks) }}
        onDragEnd={drop}
      >
        <SortableContext items={blocks} strategy={verticalListSortingStrategy}>
          {blocks.map((block, index) => (
            <SortableBlock
              key={block.id}
              block={block}
              index={index}
              count={blocks.length}
              edit={edit}
              history={history}
              fresh={block.id === freshId}
              savedAnchor={savedAnchor(draft.saved, block.id)}
              anchorRefusal={refusedAnchor(draft, block)}
              onInsert={full ? null : insert}
              onRemove={remove}
            />
          ))}
        </SortableContext>
      </DndContext>

      <div className="grid gap-3 pt-4">
        {blocks.length === 0 && (
          <p className="text-center text-sm text-muted-foreground">
            Nothing here yet. Add text, a heading, or an image.
          </p>
        )}
        {full ? (
          <p className="text-center text-sm text-muted-foreground">
            A post can have at most {MAX_BLOCKS} sections.
          </p>
        ) : (
          <InsertBlock
            end
            label="Add a block"
            onInsert={(kind) => insert(kind, blocks.length)}
          />
        )}
      </div>
    </section>
  )
}

interface SortableBlockProps {
  block: Block
  index: number
  count: number
  edit: Edit
  history: PostHistory
  fresh: boolean
  savedAnchor: string | undefined
  anchorRefusal: string | null
  /** Null once the post is full. */
  onInsert: ((kind: BlockKind, index: number) => void) | null
  onRemove: (id: string) => void
}

function SortableBlock({
  block,
  index,
  count,
  edit,
  history,
  fresh,
  savedAnchor,
  anchorRefusal,
  onInsert,
  onRemove,
}: SortableBlockProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: block.id })
  const card = useRef<HTMLDivElement>(null)
  const { label, icon: Icon } = BLOCK_KINDS[block.kind]
  const place = `${label}, block ${index + 1} of ${count}`

  // Text and headings put the cursor in their own box. The others only come into view.
  useEffect(() => {
    if (!fresh) return
    const box = card.current
    box?.scrollIntoView({ block: 'nearest' })
    if (box && !box.contains(document.activeElement)) box.focus()
  }, [fresh])

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined,
        transition,
      }}
      className={cn('relative min-w-0', isDragging && 'z-10')}
    >
      {onInsert ? (
        <InsertBlock
          label={`Insert a block before ${place}`}
          onInsert={(kind) => onInsert(kind, index)}
        />
      ) : (
        <div className="h-4" />
      )}

      <div
        ref={card}
        role="group"
        aria-label={place}
        tabIndex={-1}
        className={cn(
          'rounded-xl bg-card shadow-xs ring-1 ring-foreground/10 outline-none',
          isDragging && 'shadow-lg',
        )}
      >
        <div className="flex items-center gap-1 border-b px-2 py-1.5">
          <Button
            ref={setActivatorNodeRef}
            type="button"
            variant="ghost"
            size="icon-sm"
            className="cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
            title="Drag to move"
            {...attributes}
            {...listeners}
            aria-label={`Drag ${place}`}
          >
            <GripVertical aria-hidden="true" />
          </Button>
          <span className="flex min-w-0 flex-1 items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Icon aria-hidden="true" className="size-3.5" />
            {label}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-label={`Move ${place} up`}
            title="Move up"
            disabled={index === 0}
            onClick={() => edit(moveBlock(block.id, index - 1))}
          >
            <ArrowUp aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-label={`Move ${place} down`}
            title="Move down"
            disabled={index === count - 1}
            onClick={() => edit(moveBlock(block.id, index + 1))}
          >
            <ArrowDown aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive-ink"
            aria-label={`Remove ${place}`}
            title="Remove"
            onClick={() => onRemove(block.id)}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
        <div className="p-4">
          <MemoFields
            block={block}
            edit={edit}
            history={history}
            fresh={fresh}
            savedAnchor={savedAnchor}
            anchorRefusal={anchorRefusal}
          />
        </div>
      </div>
    </div>
  )
}

/** A long post has many editors, and a drag or a keystroke touches one of them. */
const MemoFields = memo(BlockFields)

/** What a screen reader hears during a drag. The library's own words would read out the ids. */
function announcementsFor(blocks: Block[]): Announcements {
  const name = (id: UniqueIdentifier) => {
    const block = blocks.find((other) => other.id === id)
    return block ? BLOCK_KINDS[block.kind].label : 'Block'
  }
  const place = (id: UniqueIdentifier) =>
    `${blocks.findIndex((block) => block.id === id) + 1} of ${blocks.length}`

  return {
    onDragStart: ({ active }) => `Picked up ${name(active.id)}, at ${place(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${name(active.id)} moved to ${place(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? `${name(active.id)} dropped at ${place(over.id)}.` : `${name(active.id)} dropped.`,
    onDragCancel: ({ active }) => `${name(active.id)} stays at ${place(active.id)}.`,
  }
}
