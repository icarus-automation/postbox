import { useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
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
  DialogTrigger,
} from '@/components/ui/dialog'
import { errorMessage } from '@/lib/api'
import { deleteTerm, termsQuery, type Term, type TermKind } from './blog-terms'
import { TERM_COPY } from './term-copy'

interface DeleteTermDialogProps {
  kind: TermKind
  term: Term
  /** Takes focus, because the row and its button are gone. */
  onDeleted: () => void
}

export function DeleteTermDialog({ kind, term, onDeleted }: DeleteTermDialogProps) {
  const queryClient = useQueryClient()
  const copy = TERM_COPY[kind]
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const deleted = useRef(false)

  async function confirm() {
    setPending(true)
    setFailure(null)
    try {
      await deleteTerm(kind, term.id)
      deleted.current = true
      setOpen(false)
      queryClient.setQueryData(termsQuery(kind).queryKey, (terms) =>
        terms?.filter((other) => other.id !== term.id),
      )
      toast.success(`Deleted ${term.name}`)
    } catch (error) {
      setFailure(errorMessage(error, 'Could not delete it. Try again.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setFailure(null)
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Delete ${term.name}`}
          title="Delete"
          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive-ink"
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent
        onCloseAutoFocus={(event) => {
          if (!deleted.current) return
          event.preventDefault()
          onDeleted()
        }}
      >
        <DialogHeader>
          <DialogTitle className="pe-8 leading-snug break-words">Delete {term.name}?</DialogTitle>
          <DialogDescription>{copy.afterDelete(term.postCount)}</DialogDescription>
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
            pendingLabel="Deleting"
            onClick={() => void confirm()}
          >
            Delete {copy.noun}
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
