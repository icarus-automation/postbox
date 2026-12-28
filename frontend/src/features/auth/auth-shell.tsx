import { cn } from 'cn'
import type { ReactNode } from 'react'
import { BrandMark } from '@/components/brand'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

interface AuthShellProps {
  heading: string
  description?: ReactNode
  footer: ReactNode
  /** More room, for a form with more than a couple of fields. */
  wide?: boolean
  children: ReactNode
}

/** The centered card every screen outside the workspace sits in. It supplies the only h1. */
export function AuthShell({ heading, description, footer, wide, children }: AuthShellProps) {
  return (
    <main
      id="main-content"
      className="flex min-h-svh flex-col items-center justify-center bg-muted px-4 py-10"
    >
      <div className={cn('grid w-full grid-cols-1 gap-6', wide ? 'max-w-lg' : 'max-w-sm')}>
        <p className="flex items-center gap-2.5 justify-self-center font-semibold tracking-tight">
          <BrandMark />
          Postbox
        </p>
        <Card>
          <CardHeader className="justify-items-center gap-1.5 text-center">
            <CardTitle className="text-xl font-semibold tracking-tight text-balance">
              <h1>{heading}</h1>
            </CardTitle>
            {description && (
              <CardDescription className="max-w-full text-balance break-words">
                {description}
              </CardDescription>
            )}
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-5">{children}</CardContent>
          <CardFooter className="justify-center gap-1 border-t text-muted-foreground">
            {footer}
          </CardFooter>
        </Card>
      </div>
    </main>
  )
}
