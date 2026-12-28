import type { QueryClient } from '@tanstack/react-query'
import { createRouter, type RouterHistory } from '@tanstack/react-router'
import { PagePending } from '@/components/page-pending'
import { RouteError } from '@/components/route-error'
import { admissionQuery, SIGNED_OUT } from '@/features/auth/admission'
import { setUnauthorizedHandler } from '@/lib/api'
import { parseSearch, stringifySearch } from '@/lib/search-params'
import { routeTree } from './routeTree.gen'

export function createAppRouter(queryClient: QueryClient, history?: RouterHistory) {
  const router = createRouter({
    routeTree,
    history,
    context: { queryClient },
    parseSearch,
    stringifySearch,
    defaultPreload: 'intent',
    scrollRestoration: true,
    defaultErrorComponent: RouteError,
    defaultPendingComponent: PagePending,
  })

  setUnauthorizedHandler(() => {
    // Several requests can come back refused at once, or one can land after signing out. The
    // first already sent the person to sign in, and a second would lose where they were.
    const admission = queryClient.getQueryData(admissionQuery.queryKey)
    if (admission?.phase !== 'admitted' && admission?.phase !== 'onboarding') return

    queryClient.setQueryData(admissionQuery.queryKey, SIGNED_OUT)
    void router.navigate({ to: '/login', search: { returnUrl: router.latestLocation.href } })
  })

  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>
  }

  interface StaticDataRouteOption {
    /** The page's name in the browser tab, before "| Postbox". */
    title?: string
  }
}
