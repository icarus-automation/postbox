import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { TriangleAlert } from 'lucide-react'
import { useState, type ReactElement } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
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
import { ApiError, errorMessage } from '@/lib/api'
import {
  createTerm,
  NAME_MAX_LENGTH,
  slugify,
  slugProblem,
  termsQuery,
  updateTerm,
  withTerm,
  type Term,
  type TermKind,
} from './blog-terms'
import { TERM_COPY } from './term-copy'

interface TermFormDialogProps {
  kind: TermKind
  /** The one to rename. Without it, the dialog adds a new one. */
  term?: Term
  /** The button that opens it. */
  trigger: ReactElement
}

export function TermFormDialog({ kind, term, trigger }: TermFormDialogProps) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="pe-8 leading-snug break-words">
            {term ? `Rename ${term.name}` : `Add ${TERM_COPY[kind].noun}`}
          </DialogTitle>
          <DialogDescription>
            {!term
              ? 'You can pick it on any post.'
              : kind === 'category'
                ? 'The link stays as it is until you change the slug.'
                : 'Its link on your site changes with the name.'}
          </DialogDescription>
        </DialogHeader>
        <TermForm kind={kind} term={term} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

function termSchema(kind: TermKind, term: Term | undefined) {
  return z.object({
    name: z
      .string()
      .transform((name) => name.trim().replace(/\s+/g, ' '))
      .pipe(
        z
          .string()
          .min(1, 'Enter a name.')
          .max(NAME_MAX_LENGTH, `Use ${NAME_MAX_LENGTH} characters or fewer.`)
          .refine(
            (name) => name === '' || slugify(name) !== '',
            'Use at least one letter or number.',
          ),
      ),
    slug: z
      .string()
      .trim()
      .superRefine((slug, context) => {
        if (kind !== 'category') return
        // A new category may leave it to the API. One that has a slug cannot lose it.
        const problem = slug === '' ? (term ? 'Enter a slug.' : null) : slugProblem(slug)
        if (problem) context.addIssue({ code: 'custom', message: problem })
      }),
  })
}

interface TermFormProps {
  kind: TermKind
  term: Term | undefined
  onSaved: () => void
}

function TermForm({ kind, term, onSaved }: TermFormProps) {
  const queryClient = useQueryClient()
  const { queryKey } = termsQuery(kind)
  const [failure, setFailure] = useState<string | null>(null)

  const { register, control, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(termSchema(kind, term)),
    // Not on blur: the error would push the buttons down under a click that is on its way.
    mode: 'onSubmit',
    defaultValues: { name: term?.name ?? '', slug: term?.slug ?? '' },
  })
  const { errors, isSubmitting } = formState
  const [name, slug] = useWatch({ control, name: ['name', 'slug'] })
  const slugChanged = term !== undefined && slug.trim() !== term.slug

  const submit = handleSubmit(async (values) => {
    setFailure(null)
    const draft = {
      name: values.name,
      ...(kind === 'category' && values.slug !== '' && { slug: values.slug }),
    }

    try {
      const saved = term ? await updateTerm(kind, term.id, draft) : await createTerm(kind, draft)

      const known = queryClient.getQueryData(queryKey) ?? []
      if (!term && known.some((other) => other.id === saved.id)) {
        // The API adds nothing when the name is in use. Saying "Added" would not be true.
        setError('name', { message: `${saved.name} already exists.` }, { shouldFocus: true })
        return
      }

      queryClient.setQueryData(queryKey, withTerm(known, saved))
      toast.success(term ? `Renamed to ${saved.name}` : `Added ${saved.name}`)
      onSaved()
    } catch (error) {
      const refusal = readRefusal(error)
      if (refusal.slug) setError('slug', { message: refusal.slug }, { shouldFocus: true })
      if (refusal.name) setError('name', { message: refusal.name }, { shouldFocus: true })
      setFailure(refusal.other)
    }
  })

  return (
    <form className="grid gap-6" noValidate onSubmit={(event) => void submit(event)}>
      {failure && <ErrorAlert title="Not saved" message={failure} />}

      <FormField
        id="term-name"
        label="Name"
        hint={
          kind === 'tag' &&
          (slugify(name) ? (
            <>
              Its link will be <span className="font-mono break-all">{slugify(name)}</span>.
            </>
          ) : (
            'The link comes from the name.'
          ))
        }
        error={errors.name?.message}
      >
        {(controlProps) => (
          <Input type="text" autoComplete="off" {...controlProps} {...register('name')} />
        )}
      </FormField>

      {kind === 'category' && (
        <FormField
          id="term-slug"
          label="Slug"
          aside={term ? undefined : 'Optional'}
          hint={
            !term ? (
              'Leave it blank to make one from the name.'
            ) : slugChanged ? (
              <span className="flex items-start gap-1.5 rounded-md bg-warning px-2.5 py-2 text-warning-ink">
                <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                Changing the slug breaks URLs that use it.
              </span>
            ) : (
              'Changing the slug breaks URLs that use it.'
            )
          }
          error={errors.slug?.message}
        >
          {(controlProps) => (
            <Input
              type="text"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="font-mono"
              {...controlProps}
              {...register('slug')}
            />
          )}
        </FormField>
      )}

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={isSubmitting}>
            Cancel
          </Button>
        </DialogClose>
        <PendingButton type="submit" pending={isSubmitting} pendingLabel="Saving">
          {term ? 'Rename' : 'Add'}
        </PendingButton>
      </DialogFooter>
    </form>
  )
}

interface Refusal {
  name: string | null
  slug: string | null
  other: string | null
}

/** Sorts what the API refused by the field it is about, which only its wording tells. */
function readRefusal(error: unknown): Refusal {
  const refused = error instanceof ApiError && (error.status === 409 || error.status === 400)
  if (!refused || error.messages.length === 0) {
    return { name: null, slug: null, other: errorMessage(error, 'Could not save it. Try again.') }
  }

  const aboutSlug = (line: string) => /\bslug\b/i.test(line)
  // A conflict that does not mention the slug is about the name.
  const aboutName = (line: string) =>
    !aboutSlug(line) && (error.status === 409 || /\bname\b/i.test(line))
  const join = (lines: string[]) => lines.join('. ') || null

  return {
    slug: join(error.messages.filter(aboutSlug)),
    name: join(error.messages.filter(aboutName)),
    other: join(error.messages.filter((line) => !aboutSlug(line) && !aboutName(line))),
  }
}
