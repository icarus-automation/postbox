import { createLink } from '@tanstack/react-router'
import { cva } from 'class-variance-authority'
import { cn } from 'cn'
import type { ComponentProps, ReactNode } from 'react'

const filterLink = cva(
  'inline-flex items-center text-sm whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
  {
    variants: {
      shape: {
        /** One of a few, inside `FilterTabs`. */
        tab: 'h-full rounded-md px-3 font-medium',
        /** Stands alone, so a long row of them can wrap. */
        pill: 'h-8 rounded-full border px-3',
      },
      active: { true: '', false: 'text-muted-foreground hover:text-foreground' },
    },
    compoundVariants: [
      { shape: 'tab', active: true, class: 'bg-background text-foreground shadow-sm' },
      {
        shape: 'pill',
        active: true,
        class: 'border-primary bg-primary font-medium text-primary-foreground',
      },
      { shape: 'pill', active: false, class: 'bg-background hover:bg-muted' },
    ],
  },
)

interface FilterAnchorProps extends ComponentProps<'a'> {
  shape: 'tab' | 'pill'
  /**
   * Whether the list has this filter on. The router's own idea of an active link is not enough,
   * because it counts the page number, which is not part of a filter.
   */
  active: boolean
}

function FilterAnchor({ shape, active, className, ...props }: FilterAnchorProps) {
  return (
    <a
      {...props}
      aria-current={active ? 'page' : undefined}
      className={cn(filterLink({ shape, active }), className)}
    />
  )
}

/** A link that filters the list it is above. */
export const FilterLink = createLink(FilterAnchor)

/** The track that holds a few `FilterLink` tabs. `label` says what they filter. */
export function FilterTabs({ label, children }: { label: string; children: ReactNode }) {
  return (
    <nav
      aria-label={label}
      className="inline-flex h-9 w-fit items-center rounded-lg bg-muted p-1"
    >
      {children}
    </nav>
  )
}
