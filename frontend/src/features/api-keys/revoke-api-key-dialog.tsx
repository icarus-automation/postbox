import { useQueryClient } from '@tanstack/react-query'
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
  DialogTrigger,
} from '@/components/ui/dialog'
import { errorMessage } from '@/lib/api'
import { apiKeysQuery, revokeApiKey, type ApiKey } from './api-keys'

export function RevokeApiKeyDialog({ apiKey }: { apiKey: ApiKey }) {
  const queryClient = useQueryClient()
  const name = apiKey.name ?? 'this key'
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  async function confirm() {
    setPending(true)
    setFailure(null)
    try {
      const revoked = await revokeApiKey(apiKey.id)
      setOpen(false)
      queryClient.setQueryData(apiKeysQuery.queryKey, (keys) =>
        keys?.map((key) => (key.id === revoked.id ? revoked : key)),
      )
      toast.success(`Revoked ${apiKey.name ?? 'the key'}`)
    } catch (error) {
      setFailure(errorMessage(error, 'Could not revoke the key. Try again.'))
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
        <Button variant="outline" size="sm" aria-label={`Revoke ${name}`}>
          Revoke
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="pe-8 leading-snug break-words">Revoke {name}?</DialogTitle>
          <DialogDescription>
            Anything that uses this key stops working right away. You cannot undo this. Make a new
            key if something still needs access.
          </DialogDescription>
        </DialogHeader>
        {failure && <ErrorAlert title="Not revoked" message={failure} />}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={pending}>
              Cancel
            </Button>
          </DialogClose>
          <PendingButton
            variant="destructive"
            pending={pending}
            pendingLabel="Revoking"
            onClick={() => void confirm()}
          >
            Revoke key
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
