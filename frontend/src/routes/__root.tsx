import type { QueryClient } from '@tanstack/react-query'
import { createRootRouteWithContext, Outlet, useMatches } from '@tanstack/react-router'
import { useEffect } from 'react'
import { Toaster } from '@/components/ui/sonner'

const APP_NAME = 'Postbox'

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: Root,
})

function Root() {
  const page = useMatches({
    select: (matches) => matches.findLast((match) => match.staticData.title)?.staticData.title,
  })

  useEffect(() => {
    document.title = page ? `${page} | ${APP_NAME}` : APP_NAME
  }, [page])

  return (
    <>
      <Outlet />
      <Toaster
        position="bottom-right"
        duration={4000}
        // Clear of the phone's navigation bar.
        mobileOffset={{ bottom: 'calc(5rem + env(safe-area-inset-bottom))' }}
      />
    </>
  )
}
