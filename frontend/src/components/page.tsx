import { createLink } from '@tanstack/react-router'
import { cn } from 'cn'
import { ArrowLeft } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'

interface PageProps {
  /** Caps a page of forms and text at a readable width. Tables take the whole column. */
  narrow?: boolean
  children: ReactNode
}

/** The frame of every screen inside the shell. */
export function Page({ narrow = false, children }: PageProps) {
  return (
    <div className={cn('grid w-full min-w-0 grid-cols-1 gap-6', narrow && 'max-w-3xl')}>
      {children}
    </div>
  )
}

interface PageHeaderProps {
  title: ReactNode
  description?: ReactNode
  /** The page's main buttons, at the end of the title's row. */
  action?: ReactNode
}

/** The page's only h1, what the page is for, and what to do there. */
export function PageHeader({ title, description, action }: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
      <div className="grid min-w-0 grid-cols-1 gap-1.5">
        <h1 className="text-2xl font-semibold tracking-tight break-words">{title}</h1>
        {description && (
          <div className="max-w-2xl text-sm leading-6 text-muted-foreground">{description}</div>
        )}
      </div>
      {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
    </header>
  )
}

function BackAnchor({ children, className, ...props }: ComponentProps<'a'>) {
  return (
    <a
      {...props}
      className={cn(
        '-mb-3 inline-flex w-fit items-center gap-1.5 rounded-md text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50',
        className,
      )}
    >
      <ArrowLeft aria-hidden="true" className="size-4" />
      {children}
    </a>
  )
}

/** The way back to the list a page came from, above its header. */
export const BackLink = createLink(BackAnchor)
