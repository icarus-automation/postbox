import { Archive, ArchiveRestore, Ellipsis, Eye, EyeOff, Pencil, Trash2 } from 'lucide-react'
import { useRef, type Ref } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Spinner } from '@/components/ui/spinner'
import type { PublicationMove, PublicationStatus } from './publication'

interface PublicationRowMenuProps {
  /** What the row is called, for a screen reader. */
  name: string
  status: PublicationStatus
  buttonRef: Ref<HTMLButtonElement>
  /** A move is on its way, so the menu takes no other. */
  moving: boolean
  onMove: (move: PublicationMove) => void
  onEdit: () => void
  onDelete: () => void
}

/** What to do with a row of a list. An archived one is restored before anything else. */
export function PublicationRowMenu({
  name,
  status,
  buttonRef,
  moving,
  onMove,
  onEdit,
  onDelete,
}: PublicationRowMenuProps) {
  const opensDialog = useRef(false)

  function openDialog(open: () => void) {
    opensDialog.current = true
    open()
  }

  return (
    // Not modal, because a modal menu holds on to focus while the dialog opens.
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          ref={buttonRef}
          variant="ghost"
          size="icon-sm"
          aria-label={`Actions for ${name}`}
          title="Actions"
          className="text-muted-foreground"
        >
          {moving ? <Spinner aria-label="Saving" /> : <Ellipsis aria-hidden="true" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        // Moving the pointer over a menu that is fading out would take focus from the dialog.
        className="data-closed:pointer-events-none"
        onCloseAutoFocus={(event) => {
          // The dialog takes focus. Without one, it goes back to the button as usual.
          if (opensDialog.current) event.preventDefault()
          opensDialog.current = false
        }}
      >
        <DropdownMenuItem disabled={moving} onSelect={() => openDialog(onEdit)}>
          <Pencil aria-hidden="true" />
          Edit
        </DropdownMenuItem>
        {status === 'draft' && (
          <DropdownMenuItem disabled={moving} onSelect={() => onMove('publish')}>
            <Eye aria-hidden="true" />
            Publish
          </DropdownMenuItem>
        )}
        {status === 'published' && (
          <DropdownMenuItem disabled={moving} onSelect={() => onMove('unpublish')}>
            <EyeOff aria-hidden="true" />
            Unpublish
          </DropdownMenuItem>
        )}
        {status === 'archived' ? (
          <DropdownMenuItem disabled={moving} onSelect={() => onMove('restore')}>
            <ArchiveRestore aria-hidden="true" />
            Restore
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem disabled={moving} onSelect={() => onMove('archive')}>
            <Archive aria-hidden="true" />
            Archive
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={moving}
          className="text-destructive-ink focus:bg-destructive/10 focus:text-destructive-ink"
          onSelect={() => openDialog(onDelete)}
        >
          <Trash2 aria-hidden="true" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
