import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { cn } from 'cn'
import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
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
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { webAddress } from '@/features/blog/editor/web-address'
import { statusNote } from '@/features/publishing/publication'
import { PublishedField } from '@/features/publishing/published-field'
import { ApiError, errorMessage } from '@/lib/api'
import {
  AFFILIATION_MAX_LENGTH,
  characterCount,
  NAME_MAX_LENGTH,
  QUOTE_MAX_LENGTH,
  SOURCE_URL_MAX_LENGTH,
  type Testimonial,
} from './testimonials'
import { createTestimonial, refreshTestimonials, saveTestimonial } from './testimonials-api'

interface TestimonialFormDialogProps {
  /** The one to edit. Without it, the dialog adds a new one. */
  testimonial?: Testimonial
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Puts focus somewhere once the dialog is closed, because it has no trigger of its own. */
  onFocusReturn: () => void
}

export function TestimonialFormDialog({
  testimonial,
  open,
  onOpenChange,
  onFocusReturn,
}: TestimonialFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl"
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          onFocusReturn()
        }}
      >
        <DialogHeader>
          <DialogTitle>{testimonial ? 'Edit testimonial' : 'New testimonial'}</DialogTitle>
          <DialogDescription>
            {testimonial
              ? statusNote(testimonial.status)
              : 'What someone said about you, in their own words.'}
          </DialogDescription>
        </DialogHeader>
        <TestimonialForm testimonial={testimonial} onSaved={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

function limited(max: number) {
  return z
    .string()
    .trim()
    .refine((text) => characterCount(text) <= max, `Use ${max} characters or fewer.`)
}

const SOURCE_PROBLEM = 'Enter a web address, such as https://www.trustpilot.com/reviews/1.'

const schema = z.object({
  quote: limited(QUOTE_MAX_LENGTH).refine((text) => text !== '', 'Enter the quote.'),
  name: limited(NAME_MAX_LENGTH).refine((text) => text !== '', 'Enter a name.'),
  affiliation: limited(AFFILIATION_MAX_LENGTH),
  sourceUrl: z.string().transform((typed, context) => {
    if (typed.trim() === '') return null
    const address = webAddress(typed)
    // The API wants a full domain name. `https://trustpilot` is an address, but not a public one.
    if (address && new URL(address).hostname.includes('.')) {
      if (address.length <= SOURCE_URL_MAX_LENGTH) return address
      context.addIssue({
        code: 'custom',
        message: `Use ${SOURCE_URL_MAX_LENGTH} characters or fewer.`,
      })
      return z.NEVER
    }
    context.addIssue({ code: 'custom', message: SOURCE_PROBLEM })
    return z.NEVER
  }),
  isPublished: z.boolean(),
})

interface TestimonialFormProps {
  testimonial: Testimonial | undefined
  onSaved: () => void
}

function TestimonialForm({ testimonial, onSaved }: TestimonialFormProps) {
  const queryClient = useQueryClient()
  const [failure, setFailure] = useState<string | null>(null)

  const { register, control, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(schema),
    // Not on blur: the error would push the buttons down under a click that is on its way.
    mode: 'onSubmit',
    defaultValues: {
      quote: testimonial?.quote ?? '',
      name: testimonial?.name ?? '',
      affiliation: testimonial?.affiliation ?? '',
      sourceUrl: testimonial?.sourceUrl ?? '',
      isPublished: testimonial?.status === 'published',
    },
  })
  const { errors, isSubmitting, dirtyFields } = formState
  const quote = useWatch({ control, name: 'quote' })

  const submit = handleSubmit(async ({ affiliation, isPublished, ...words }) => {
    setFailure(null)
    const body = {
      ...words,
      affiliation: affiliation || null,
      // Only when someone moved the switch. It may have been published or archived since.
      ...(dirtyFields.isPublished && { isPublished }),
    }

    try {
      if (testimonial) await saveTestimonial(testimonial.id, body)
      else await createTestimonial(body)
    } catch (error) {
      const aboutSource =
        error instanceof ApiError && error.messages.some((line) => line.startsWith('sourceUrl'))
      if (aboutSource) setError('sourceUrl', { message: SOURCE_PROBLEM }, { shouldFocus: true })
      else setFailure(errorMessage(error, 'Could not save it. Try again.'))
      return
    }
    if (dirtyFields.isPublished) {
      toast.success(isPublished ? 'Testimonial published' : 'Testimonial unpublished')
    } else {
      toast.success(testimonial ? 'Testimonial saved' : 'Testimonial saved as a draft')
    }
    await refreshTestimonials(queryClient)
    onSaved()
  })

  return (
    <form className="grid gap-5" noValidate onSubmit={(event) => void submit(event)}>
      {failure && <ErrorAlert title="Not saved" message={failure} />}

      <FormField
        id="testimonial-quote"
        label="Quote"
        aside={<CharacterCount text={quote} max={QUOTE_MAX_LENGTH} />}
        hint="Plain text. Your website shows it exactly as you type it."
        error={errors.quote?.message}
      >
        {(controlProps) => (
          <Textarea className="min-h-28" {...controlProps} {...register('quote')} />
        )}
      </FormField>

      <div className="grid items-start gap-5 sm:grid-cols-2 sm:gap-4">
        <FormField id="testimonial-name" label="Name" error={errors.name?.message}>
          {(controlProps) => (
            <Input type="text" autoComplete="off" {...controlProps} {...register('name')} />
          )}
        </FormField>
        <FormField
          id="testimonial-affiliation"
          label="Role, company or publication"
          aside="Optional"
          hint="The line under the name."
          error={errors.affiliation?.message}
        >
          {(controlProps) => (
            <Input type="text" autoComplete="off" {...controlProps} {...register('affiliation')} />
          )}
        </FormField>
      </div>

      <FormField
        id="testimonial-source"
        label="Source link"
        aside="Optional"
        hint="Where they said it. Websites show it as a link, such as “Read on Trustpilot”."
        error={errors.sourceUrl?.message}
      >
        {(controlProps) => (
          <Input
            type="url"
            inputMode="url"
            autoComplete="off"
            placeholder="https://"
            {...controlProps}
            {...register('sourceUrl')}
          />
        )}
      </FormField>

      {testimonial?.status !== 'archived' && (
        <Controller
          control={control}
          name="isPublished"
          render={({ field: { ref, value, onChange, onBlur } }) => (
            <PublishedField
              isLive={testimonial?.status === 'published'}
              ref={ref}
              checked={value}
              onCheckedChange={onChange}
              onBlur={onBlur}
            />
          )}
        />
      )}

      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={isSubmitting}>
            Cancel
          </Button>
        </DialogClose>
        <PendingButton type="submit" pending={isSubmitting} pendingLabel="Saving">
          {testimonial ? 'Save' : 'Add testimonial'}
        </PendingButton>
      </DialogFooter>
    </form>
  )
}

/** Counts what the API would count, which leaves out the spaces around the text. */
function CharacterCount({ text, max }: { text: string; max: number }) {
  const count = characterCount(text.trim())

  return (
    <span className={cn('tabular-nums', count > max && 'font-medium text-destructive-ink')}>
      {count}/{max}
      <span className="sr-only"> characters</span>
    </span>
  )
}
