import { cn } from 'cn'
import { Mailbox } from 'lucide-react'

/** The Postbox mark: a mailbox on a dark tile. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground',
        className,
      )}
    >
      <Mailbox className="size-4.5" />
    </span>
  )
}
