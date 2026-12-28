import { createAuthClient } from 'better-auth/client'
import { API_ORIGIN } from '@/lib/env'

/**
 * Sends the browser to Google. `returnUrl` must already be safe. The URLs are absolute so
 * that Google's answer comes back to this app and not to the API.
 */
export async function continueWithGoogle(returnUrl: string | undefined): Promise<void> {
  // The base URL holds no path. If it did, the client would ignore `basePath`.
  const client = createAuthClient({
    baseURL: API_ORIGIN,
    basePath: '/api/v1/auth',
    fetchOptions: { credentials: 'include' },
  })

  const { origin } = window.location
  const back = returnUrl ? `?${new URLSearchParams({ returnUrl })}` : ''
  const { error } = await client.signIn.social({
    provider: 'google',
    callbackURL: `${origin}${returnUrl ?? '/'}`,
    errorCallbackURL: `${origin}/login${back}`,
  })

  if (error) throw new Error(error.message || 'Could not continue with Google.')
}
