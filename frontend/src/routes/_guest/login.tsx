import { createFileRoute } from '@tanstack/react-router'
import { Login } from '@/features/auth/login'
import { textParam } from '@/lib/search-params'

interface LoginSearch {
  /** Set by the guard when it turned someone away from a page. */
  returnUrl?: string
  /** Set by Better Auth when a Google sign-in failed. */
  error?: string
}

export const Route = createFileRoute('/_guest/login')({
  staticData: { title: 'Sign in' },
  validateSearch: (search): LoginSearch => ({
    returnUrl: textParam(search.returnUrl),
    error: textParam(search.error),
  }),
  component: Login,
})
