import { Eye, Pencil, Redo2, Undo2 } from 'lucide-react'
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
import { formatDateTime } from '@/lib/format'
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
}: PostHeaderProps) {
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
