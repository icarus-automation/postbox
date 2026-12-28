import { CircleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

interface ErrorAlertProps {
  title: string
  message: ReactNode
  /** Adds a "Try again" button. */
  onRetry?: () => void
  /** More buttons, after "Try again". */
  children?: ReactNode
}

/** A failure stays on the page beside what failed, because it needs reading and retrying. */
export function ErrorAlert({ title, message, onRetry, children }: ErrorAlertProps) {
  return (
    <Alert variant="destructive">
      <CircleAlert aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
      {(onRetry || children) && (
        <div className="col-start-2 mt-3 flex flex-wrap gap-2 text-foreground">
          {onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              Try again
            </Button>
          )}
          {children}
        </div>
      )}
    </Alert>
  )
}
