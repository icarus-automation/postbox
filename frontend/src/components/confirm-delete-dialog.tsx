import { useState, type ReactNode } from 'react'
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

interface ConfirmDeleteDialogProps {
  title: ReactNode
  /** What goes with it. */
  description: ReactNode
  /** What it deletes, such as "testimonial". */
  noun: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Deletes it, and throws what the API refused. The dialog stays open until it is done. */
  onDelete: () => Promise<void>
  /** Puts focus somewhere once the dialog is closed, because it has no trigger of its own. */
  onFocusReturn: () => void
}

export function ConfirmDeleteDialog({
  title,
  description,
  noun,
  open,
  onOpenChange,
  onDelete,
  onFocusReturn,
}: ConfirmDeleteDialogProps) {
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  async function confirm() {
    setPending(true)
    setFailure(null)
    try {
      await onDelete()
    } catch (error) {
      setFailure(errorMessage(error, 'Could not delete it. Try again.'))
      setPending(false)
      return
    }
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
          <DialogTitle className="pe-8 leading-snug wrap-anywhere">{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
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
            pendingLabel={`Deleting the ${noun}`}
            onClick={() => void confirm()}
          >
            Delete {noun}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
