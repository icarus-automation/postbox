import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { KeyRound, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { CopyButton } from '@/components/copy-button'
import { EmptyState } from '@/components/empty-state'
import { ErrorAlert } from '@/components/error-alert'
import { PendingButton } from '@/components/pending-button'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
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
import { Skeleton } from '@/components/ui/skeleton'
import { SettingsPage } from '@/features/settings/settings-page'
import { errorMessage, hasStatus } from '@/lib/api'
import { integrationKeyQuery, rotateIntegrationKey } from './integration-key'

export function IntegrationKeySettings() {
  return (
    <SettingsPage
      narrow
      title="Integration key"
      description="The one key your website uses to read published posts, testimonials and entries and send leads. It cannot read your leads or change anything, so it is safe in website code."
    >
      <KeyPanel />
    </SettingsPage>
  )
}

function KeyPanel() {
  const { data, error, refetch } = useQuery(integrationKeyQuery)

  if (hasStatus(error, 404)) return <CreateKey />

  if (!data && error) {
    return (
      <ErrorAlert
        title="Could not load the integration key"
        message={errorMessage(error, 'Could not load the integration key.')}
        onRetry={() => void refetch()}
      />
    )
  }

  return (
    <>
      <section aria-labelledby="integration-key-heading">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 id="integration-key-heading">Your key</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/50 py-2 ps-4 pe-2">
                <code className="min-w-0 font-mono text-sm break-all">{data.key}</code>
                <CopyButton
                  value={data.key}
                  label="Copy integration key"
                  confirmation="Integration key copied"
                />
              </div>
            ) : (
              <div role="status">
                <span className="sr-only">Loading the integration key</span>
                <Skeleton className="h-12 w-full rounded-lg" />
              </div>
            )}
          </CardContent>
          {data && (
            <CardFooter className="flex-wrap justify-between gap-3 border-t">
              <p className="text-muted-foreground">Replace it if it is misused.</p>
              <RotateDialog />
            </CardFooter>
          )}
        </Card>
      </section>

      <p className="text-sm leading-6 text-muted-foreground">
        Need to connect a site?{' '}
        <Link to="/developers" className="text-foreground underline underline-offset-4">
          Open Developers
        </Link>{' '}
        for a prompt you can paste to an AI agent and a short reference.
      </p>
    </>
  )
}

/** Makes a key and shows it. `done` is the toast, and `fallback` the error with no reason. */
function useRotate(done: string, fallback: string) {
  const queryClient = useQueryClient()
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  async function rotate(): Promise<boolean> {
    setPending(true)
    setFailure(null)
    try {
      const key = await rotateIntegrationKey()
      queryClient.setQueryData(integrationKeyQuery.queryKey, key)
      toast.success(done)
      return true
    } catch (error) {
      setFailure(errorMessage(error, fallback))
      return false
    } finally {
      setPending(false)
    }
  }

  return { rotate, pending, failure, clearFailure: () => setFailure(null) }
}

/** An organization can have no key yet. There is nothing to cut off, so this asks nothing. */
function CreateKey() {
  const { rotate, pending, failure } = useRotate(
    'Integration key created',
    'Could not create the key. Try again.',
  )

  return (
    <>
      {failure && <ErrorAlert title="Not created" message={failure} />}
      <EmptyState
        icon={KeyRound}
        title="No integration key yet"
        action={
          <PendingButton pending={pending} pendingLabel="Creating" onClick={() => void rotate()}>
            Create a key
          </PendingButton>
        }
      >
        Your website needs one to read your content and send leads.
      </EmptyState>
    </>
  )
}

function RotateDialog() {
  const [open, setOpen] = useState(false)
  const { rotate, pending, failure, clearFailure } = useRotate(
    'Integration key rotated',
    'Could not rotate the key. Try again.',
  )

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        clearFailure()
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <RefreshCw aria-hidden="true" />
          Rotate key
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rotate the integration key?</DialogTitle>
          <DialogDescription>
            The current key stops working right away. Any website that uses it gets errors until you
            paste in the new key.
          </DialogDescription>
        </DialogHeader>
        {failure && <ErrorAlert title="Not rotated" message={failure} />}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={pending}>
              Cancel
            </Button>
          </DialogClose>
          <PendingButton
            variant="destructive"
            pending={pending}
            pendingLabel="Rotating"
            onClick={() => {
              void rotate().then((rotated) => {
                if (rotated) setOpen(false)
              })
            }}
          >
            Rotate key
          </PendingButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
