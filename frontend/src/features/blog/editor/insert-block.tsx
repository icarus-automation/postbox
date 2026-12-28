import { cn } from 'cn'
import { Plus } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { BlockKind } from '../posts'
import { BLOCK_KINDS, BLOCK_MENU } from './block-kinds'

interface InsertBlockProps {
  /** Where the new block goes, such as "Insert a block at the start". */
  label: string
  /** The one at the foot of the post shows as a button. The others are lines between blocks. */
  end?: boolean
  onInsert: (kind: BlockKind) => void
}

export function InsertBlock({ label, end = false, onInsert }: InsertBlockProps) {
  const inserted = useRef(false)

  return (
    // Not modal, because a modal menu pulls focus back from the new block while it closes.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        {end ? (
          <Button type="button" variant="outline" className="w-full border-dashed shadow-none">
            <Plus aria-hidden="true" />
            Add a block
          </Button>
        ) : (
          <button
            type="button"
            aria-label={label}
            title="Insert a block here"
            className="group/insert flex h-8 w-full items-center gap-2 rounded-md outline-none"
          >
            <InsertLine />
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full border bg-background text-muted-foreground shadow-xs transition-colors group-hover/insert:border-primary group-hover/insert:bg-primary group-hover/insert:text-primary-foreground group-focus-visible/insert:ring-3 group-focus-visible/insert:ring-ring/50 group-data-[state=open]/insert:border-primary group-data-[state=open]/insert:bg-primary group-data-[state=open]/insert:text-primary-foreground">
              <Plus aria-hidden="true" className="size-3.5" />
            </span>
            <InsertLine />
          </button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="center"
        // Moving the pointer over a menu that is fading out would take focus from the new block.
        className="data-closed:pointer-events-none"
        onCloseAutoFocus={(event) => {
          // The new block takes focus. Without one, it goes back to the button as usual.
          if (inserted.current) event.preventDefault()
          inserted.current = false
        }}
      >
        {BLOCK_MENU.map((kind) => {
          const { label: name, icon: Icon } = BLOCK_KINDS[kind]
          return (
            <DropdownMenuItem
              key={kind}
              onSelect={() => {
                inserted.current = true
                onInsert(kind)
              }}
            >
              <Icon aria-hidden="true" className="text-muted-foreground" />
              {name}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function InsertLine() {
  return (
    <span
      className={cn(
        'h-px flex-1 bg-border opacity-0 transition-opacity',
        'group-hover/insert:opacity-100 group-focus-visible/insert:opacity-100 group-data-[state=open]/insert:opacity-100',
      )}
    />
  )
}
