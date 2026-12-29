import { useQueryClient } from '@tanstack/react-query'
import { Ellipsis, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useAdmitted } from '@/features/auth/admission'
import { DeletePostDialog } from './delete-post-dialog'
import { draftKey, dropDraft } from './post-draft-storage'
import type { PostSummary } from './posts'
import { refreshPostLists } from './posts-api'

interface PostRowMenuProps {
  post: PostSummary
  /** Takes focus after a delete, because the row and its button are gone. */
  onRowGone: () => void
}

/** What to do with a post without opening it. */
export function PostRowMenu({ post, onRowGone }: PostRowMenuProps) {
  const queryClient = useQueryClient()
  const { user, workspace } = useAdmitted()
  const [deleting, setDeleting] = useState(false)
  const menuButton = useRef<HTMLButtonElement>(null)
  const opensDialog = useRef(false)

  async function forget() {
    dropDraft(draftKey(workspace.id, user.id, post.id))
    await refreshPostLists(queryClient)
  }

  return (
    <>
      {/* Not modal, because a modal menu holds on to focus while the dialog opens. */}
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            ref={menuButton}
            variant="ghost"
            size="icon-sm"
            aria-label={`Actions for ${post.title}`}
            title="Actions"
            className="text-muted-foreground"
          >
            <Ellipsis aria-hidden="true" />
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
          <DropdownMenuItem
            className="text-destructive-ink focus:bg-destructive/10 focus:text-destructive-ink"
            onSelect={() => {
              opensDialog.current = true
              setDeleting(true)
            }}
          >
            <Trash2 aria-hidden="true" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DeletePostDialog
        post={post}
        open={deleting}
        onOpenChange={setDeleting}
        onDeleted={forget}
        onFocusReturn={() => {
          if (menuButton.current) menuButton.current.focus()
          else onRowGone()
        }}
      />
    </>
  )
}
