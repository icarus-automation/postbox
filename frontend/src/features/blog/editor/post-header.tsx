import { Eye, Pencil, Redo2, Trash2, Undo2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { PendingButton } from '@/components/pending-button'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { useCanDeletePosts } from '@/features/auth/admission'
import { formatDateTime } from '@/lib/format'
import { DeletePostDialog } from '../delete-post-dialog'
import { NEW_POST_ID, type EditorPost } from '../posts'
import { PostStatusBadge } from '../status-badge'
import type { PostHistory } from './block-fields'

/** What the editor is waiting for. */
export type Pending = 'save' | 'publish' | 'unpublish' | null

interface PostHeaderProps {
  /** The post as last saved. */
  saved: EditorPost
  unsaved: boolean
  pending: Pending
  previewing: boolean
  history: PostHistory
  canUndo: boolean
  canRedo: boolean
  onPreviewChange: (previewing: boolean) => void
  onSave: () => void
  onPublish: () => void
  onUnpublish: () => void
  /** The post is gone. */
  onDeleted: () => Promise<void>
}

/** Where the post stands, and what to do with it. */
export function PostHeader({
  saved,
  unsaved,
  pending,
  previewing,
  history,
  canUndo,
  canRedo,
  onPreviewChange,
  onSave,
  onPublish,
  onUnpublish,
  onDeleted,
}: PostHeaderProps) {
  const canDelete = useCanDeletePosts()
  const published = saved.status === 'published'
  const busy = pending !== null

  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <PostStatusBadge status={saved.status} />
        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          {unsaved ? (
            <>
              <span aria-hidden="true" className="size-1.5 rounded-full bg-warning-ink" />
              Unsaved changes
            </>
          ) : saved.id === NEW_POST_ID ? (
            'Not saved yet'
          ) : (
            `Saved ${formatDateTime(saved.updatedAt)}`
          )}
        </p>
      </div>

      {/* On a phone it sits beside the status, because the buttons below fill their row. */}
      {canDelete && saved.id !== NEW_POST_ID && (
        <DeleteButton post={saved} disabled={busy} onDeleted={onDeleted} />
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="History" className="flex items-center">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
            disabled={!canUndo}
            onClick={history.undo}
          >
            <Undo2 aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Redo"
            title="Redo (Ctrl+Y)"
            disabled={!canRedo}
            onClick={history.redo}
          >
            <Redo2 aria-hidden="true" />
          </Button>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onPreviewChange(!previewing)}
        >
          {previewing ? <Pencil aria-hidden="true" /> : <Eye aria-hidden="true" />}
          {previewing ? 'Back to editing' : 'Preview'}
        </Button>

        {published ? (
          <>
            <UnpublishDialog pending={pending} onConfirm={onUnpublish} />
            <PendingButton
              type="button"
              size="sm"
              disabled={busy}
              pending={pending === 'save'}
              pendingLabel="Updating the post"
              onClick={onSave}
            >
              {pending === 'save' ? 'Updating' : 'Update'}
            </PendingButton>
          </>
        ) : (
          <>
            <PendingButton
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              pending={pending === 'save'}
              pendingLabel="Saving the draft"
              onClick={onSave}
            >
              {pending === 'save' ? 'Saving' : 'Save draft'}
            </PendingButton>
            <PendingButton
              type="button"
              size="sm"
              disabled={busy}
              pending={pending === 'publish'}
              pendingLabel="Publishing the post"
              onClick={onPublish}
            >
              {pending === 'publish' ? 'Publishing' : 'Publish'}
            </PendingButton>
          </>
        )}
      </div>
    </header>
  )
}

interface DeleteButtonProps {
  post: EditorPost
  disabled: boolean
  onDeleted: () => Promise<void>
}

function DeleteButton({ post, disabled, onDeleted }: DeleteButtonProps) {
  const [asking, setAsking] = useState(false)
  const button = useRef<HTMLButtonElement>(null)

  return (
    <>
      <Button
        ref={button}
        type="button"
        variant="ghost"
        size="sm"
        disabled={disabled}
        className="ms-auto hover:bg-destructive/10 hover:text-destructive-ink"
        onClick={() => setAsking(true)}
      >
        <Trash2 aria-hidden="true" />
        <span className="max-sm:sr-only">Delete</span>
      </Button>
      <DeletePostDialog
        post={post}
        open={asking}
        onOpenChange={setAsking}
        onDeleted={onDeleted}
        onFocusReturn={() => button.current?.focus()}
      />
    </>
  )
}

/** Taking a post off the site breaks its links, so it asks first. */
function UnpublishDialog({ pending, onConfirm }: { pending: Pending; onConfirm: () => void }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <PendingButton
          type="button"
          variant="outline"
          size="sm"
          disabled={pending !== null}
          pending={pending === 'unpublish'}
          pendingLabel="Unpublishing the post"
        >
          {pending === 'unpublish' ? 'Unpublishing' : 'Unpublish'}
        </PendingButton>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Unpublish this post?</DialogTitle>
          <DialogDescription>
            It comes off your site until you publish it again, and links to it stop working.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Keep it published</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button onClick={onConfirm}>Unpublish</Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
