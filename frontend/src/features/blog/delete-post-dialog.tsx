import { useState } from 'react'
import { toast } from 'sonner'
import { ErrorAlert } from '@/components/error-alert'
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
} from '@/components/ui/dialog'
import { errorMessage } from '@/lib/api'
import type { PostSummary } from './posts'
import { deletePost } from './posts-api'

interface DeletePostDialogProps {
  post: Pick<PostSummary, 'id' | 'title' | 'status'>
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The post is gone. The dialog stays up until this is done. */
  onDeleted: () => Promise<void>
  /** Puts focus somewhere once the dialog is closed, because it has no trigger of its own. */
  onFocusReturn: () => void
}

/** Asks before a post is deleted, from the list and from the editor. */
export function DeletePostDialog({
  post,
  open,
  onOpenChange,
  onDeleted,
  onFocusReturn,
}: DeletePostDialogProps) {
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  async function confirm() {
    setPending(true)
    setFailure(null)
    try {
      await deletePost(post.id)
    } catch (error) {
      setFailure(errorMessage(error, 'Could not delete it. Try again.'))
      setPending(false)
      return
    }
    toast.success(`Deleted ${post.title}`)
    await onDeleted()
    setPending(false)
    onOpenChange(false)
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Closing would not stop a delete that is on its way.
        if (pending) return
        onOpenChange(next)
        setFailure(null)
      }}
    >
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          onFocusReturn()
        }}
      >
        <DialogHeader>
          <DialogTitle className="pe-8 leading-snug wrap-anywhere">
            Delete “{post.title}”?
          </DialogTitle>
          <DialogDescription>
            {post.status === 'published' &&
              'It comes off your site, and links to it stop working. '}
            This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        {failure && <ErrorAlert title="Not deleted" message={failure} />}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={pending}>
              Cancel
            </Button>
          </DialogClose>
          <PendingButton
            variant="destructive"
            pending={pending}
            pendingLabel="Deleting the post"
            onClick={() => void confirm()}
          >
            Delete post
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
