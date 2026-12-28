import { Spinner } from '@/components/ui/spinner'

/** Shown when a screen takes more than a moment to open. */
export function PagePending() {
  return (
    <div className="flex justify-center py-16">
      <Spinner className="size-6 text-muted-foreground" />
    </div>
  )
}
