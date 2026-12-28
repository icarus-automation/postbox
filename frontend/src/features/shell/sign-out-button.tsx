import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { LogOut } from 'lucide-react'
import { useState } from 'react'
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
import { signOut } from '@/features/auth/session'
import { shownError } from '@/lib/api'

/** Signing out drops work in progress, so it asks first. */
export function SignOutButton() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function leave() {
    setPending(true)
    setError(null)
    try {
      await signOut(queryClient)
      await navigate({ to: '/login' })
    } catch (cause) {
      setError(shownError(cause, 'You are still signed in. Try again.'))
      setPending(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setError(null)
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Sign out"
          title="Sign out"
          className="text-muted-foreground"
        >
          <LogOut aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Sign out?</DialogTitle>
          <DialogDescription>You will need to sign in again.</DialogDescription>
        </DialogHeader>
        {error && <ErrorAlert title="Could not sign out" message={error} />}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Stay signed in</Button>
          </DialogClose>
          <PendingButton pending={pending} pendingLabel="Signing out" onClick={() => void leave()}>
            {!pending && <LogOut aria-hidden="true" />}
            Sign out
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
