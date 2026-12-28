import type { ComponentProps } from 'react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'

interface PendingButtonProps extends ComponentProps<typeof Button> {
  pending: boolean
  /** What a screen reader hears while it works, such as "Signing in". */
  pendingLabel: string
}

/** A button that shows a spinner and refuses clicks while its action runs. */
export function PendingButton({
  pending,
  pendingLabel,
  disabled,
  children,
  ...props
}: PendingButtonProps) {
  return (
    <Button disabled={disabled || pending} {...props}>
      {pending && <Spinner aria-label={pendingLabel} />}
      {children}
    </Button>
  )
}
