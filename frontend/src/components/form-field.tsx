import { cn } from 'cn'
import type { ReactNode } from 'react'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'

/** What ties a control to its label, help text and error. Spread it onto the control. */
export interface ControlProps {
  id: string
  'aria-invalid': boolean
  'aria-describedby': string | undefined
}

interface FormFieldProps {
  id: string
  label: ReactNode
  /** Sits at the end of the label's line, such as "Optional". */
  aside?: ReactNode
  hint?: ReactNode
  error?: string | null
  className?: string
  children: (control: ControlProps) => ReactNode
}

export function FormField({ id, label, aside, hint, error, className, children }: FormFieldProps) {
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ')

  return (
    <Field className={cn('gap-1.5', className)} data-invalid={Boolean(error)}>
      <div className="flex items-baseline justify-between gap-2">
        <FieldLabel htmlFor={id} className={error ? 'text-destructive-ink' : undefined}>
          {label}
        </FieldLabel>
        {aside && <span className="text-xs text-muted-foreground">{aside}</span>}
      </div>
      {children({
        id,
        'aria-invalid': Boolean(error),
        'aria-describedby': describedBy || undefined,
      })}
      {hint && (
        <FieldDescription id={hintId} className="text-xs">
          {hint}
        </FieldDescription>
      )}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </Field>
  )
}
