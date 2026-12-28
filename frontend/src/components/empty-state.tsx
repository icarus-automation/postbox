import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'

interface EmptyStateProps {
  title: string
  /** `h1` when this is all the page has to say. */
  as?: 'h1' | 'h2'
  icon?: LucideIcon
  /** A button that fixes it. */
  action?: ReactNode
  children: ReactNode
}

export function EmptyState({
  title,
  as: Heading = 'h2',
  icon: Icon,
  action,
  children,
}: EmptyStateProps) {
  return (
    <Empty className="rounded-xl border bg-muted/30 px-6 py-16">
      <EmptyHeader>
        {Icon && (
          <EmptyMedia variant="icon" className="border bg-background shadow-xs">
            <Icon aria-hidden="true" className="size-5" />
          </EmptyMedia>
        )}
        <EmptyTitle className="text-base">
          <Heading>{title}</Heading>
        </EmptyTitle>
        <EmptyDescription>{children}</EmptyDescription>
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  )
}
