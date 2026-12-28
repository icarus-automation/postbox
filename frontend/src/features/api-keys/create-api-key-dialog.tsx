import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { CopyButton } from '@/components/copy-button'
import { ErrorAlert } from '@/components/error-alert'
import { FormField } from '@/components/form-field'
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
import { Input } from '@/components/ui/input'
import { errorMessage } from '@/lib/api'
import { apiKeysQuery, createApiKey } from './api-keys'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(100, 'Use 100 characters or fewer.'),
})

interface NewKey {
  name: string
  secret: string
}

export function CreateApiKeyDialog() {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  /** Held only while the dialog shows it. */
  const [created, setCreated] = useState<NewKey | null>(null)

  // Nobody can get the key back, so a stray click or Escape must not close the dialog on it.
  const keepOpen = (event: Event) => {
    if (created) event.preventDefault()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        // Closing during the request would make a key that nobody ever sees.
        if (!pending) setOpen(next)
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden="true" />
          Create key
        </Button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={!created}
        onInteractOutside={keepOpen}
        onEscapeKeyDown={keepOpen}
        onCloseAutoFocus={() => setCreated(null)}
      >
        {created ? (
          <ShowKey {...created} />
        ) : (
          <NameForm onPendingChange={setPending} onCreated={setCreated} />
        )}
      </DialogContent>
    </Dialog>
  )
}

function ShowKey({ name, secret }: NewKey) {
  return (
    <>
      <DialogHeader>
        <DialogTitle>Key created</DialogTitle>
        <DialogDescription>
          Copy it now and keep it on a server. This is the only time it is shown.
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-2">
        <span className="font-medium break-words">{name}</span>
        <code className="rounded-lg border bg-muted/50 p-3 font-mono text-xs leading-5 break-all">
          {secret}
        </code>
      </div>
      <DialogFooter>
        <CopyButton value={secret} label="Copy admin API key" confirmation="Admin API key copied" />
        <DialogClose asChild>
          <Button>Done</Button>
        </DialogClose>
      </DialogFooter>
    </>
  )
}

interface NameFormProps {
  onPendingChange: (pending: boolean) => void
  onCreated: (key: NewKey) => void
}

function NameForm({ onPendingChange, onCreated }: NameFormProps) {
  const queryClient = useQueryClient()
  const [failure, setFailure] = useState<string | null>(null)
  const { register, handleSubmit, formState } = useForm({
    resolver: zodResolver(schema),
    // Not on blur: the error would push the buttons down under a click that is on its way.
    mode: 'onSubmit',
    defaultValues: { name: '' },
  })
  const { errors, isSubmitting } = formState

  const submit = handleSubmit(async ({ name }) => {
    setFailure(null)
    onPendingChange(true)
    try {
      const { apiKey, secret } = await createApiKey(name)
      queryClient.setQueryData(apiKeysQuery.queryKey, (keys) => [apiKey, ...(keys ?? [])])
      onCreated({ name: apiKey.name ?? name, secret })
    } catch (error) {
      setFailure(errorMessage(error, 'Could not create the key. Try again.'))
    } finally {
      onPendingChange(false)
    }
  })

  return (
    <form className="grid gap-6" noValidate onSubmit={(event) => void submit(event)}>
      <DialogHeader>
        <DialogTitle>Create an admin API key</DialogTitle>
        <DialogDescription>
          Name it for what will use it, such as the agent or the script. The key can create drafts
          and read leads, so keep it on a server.
        </DialogDescription>
      </DialogHeader>
      {failure && <ErrorAlert title="Not created" message={failure} />}
      <FormField id="api-key-name" label="Name" error={errors.name?.message}>
        {(controlProps) => (
          <Input type="text" autoComplete="off" {...controlProps} {...register('name')} />
        )}
      </FormField>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={isSubmitting}>
            Cancel
          </Button>
        </DialogClose>
        <PendingButton type="submit" pending={isSubmitting} pendingLabel="Creating">
          Create key
        </PendingButton>
      </DialogFooter>
    </form>
  )
}
