import type { ErrorComponentProps } from '@tanstack/react-router'
import { TriangleAlert } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { reloadPage } from '@/lib/reload-page'
import { canReloadForNewCode, isStaleChunkError, reloadForNewCode } from '@/lib/stale-chunk'
import { EmptyState } from './empty-state'
import { PagePending } from './page-pending'

/**
 * Shown when a screen cannot render. A tab that is older than the last deploy cannot load
 * more screens, so the page reloads by itself to get the new code. If that did not help, or
 * the screen itself broke, the person gets the choice.
 */
export function RouteError({ error }: ErrorComponentProps) {
  const stale = isStaleChunkError(error)
  const [reloading] = useState(() => stale && canReloadForNewCode())

  useEffect(() => {
    if (reloading) reloadForNewCode()
  }, [reloading])

  if (reloading) return <PagePending />

  return (
    <div role="alert" className="px-4 py-8">
      <EmptyState
        as="h1"
        icon={TriangleAlert}
        title={stale ? 'This page did not load' : 'Something went wrong on this page'}
        action={<Button onClick={reloadPage}>Reload</Button>}
      >
        {stale
          ? 'Postbox may have been updated since you opened this tab, or your connection dropped. Reload to get the latest version.'
          : 'Reload the page and try again.'}
      </EmptyState>
    </div>
  )
}
