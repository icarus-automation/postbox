import type { QueryClient } from '@tanstack/react-query'
import { api, hasStatus } from '@/lib/api'
import { admissionQuery, refreshAdmission, SIGNED_OUT, type Admission } from './admission'

/** The API accepted the sign-in, but the session could not be used afterwards. */
export class SessionError extends Error {
  override readonly name = 'SessionError'
}

export async function signIn(
  queryClient: QueryClient,
  credentials: { email: string; password: string },
): Promise<Admission> {
  await api('/auth/sign-in/email', { method: 'POST', body: credentials })
  return startSession(
    queryClient,
    'You are signed in, but the next page did not load. Reload and try again.',
  )
}

/** The API signs a new account in, so this carries on like a sign-in. */
export async function signUp(
  queryClient: QueryClient,
  details: { name: string; email: string; password: string },
): Promise<Admission> {
  await api('/auth/sign-up/email', { method: 'POST', body: details })
  return startSession(
    queryClient,
    'Your account is ready, but the next page did not load. Reload and try again.',
  )
}

/** Ends the session. Throws when the API could not, because the person is then still signed in. */
export async function signOut(queryClient: QueryClient): Promise<void> {
  try {
    await api('/auth/sign-out', { method: 'POST', body: {} })
  } catch (error) {
    // A 401 means the session had already ended.
    if (!hasStatus(error, 401)) throw error
  }
  queryClient.setQueryData(admissionQuery.queryKey, SIGNED_OUT)
}

async function startSession(queryClient: QueryClient, unreadable: string): Promise<Admission> {
  // The last person's leads and settings must not show up under this one.
  queryClient.clear()

  let admission: Admission
  try {
    admission = await refreshAdmission(queryClient)
  } catch {
    throw new SessionError(unreadable)
  }

  if (admission.phase === 'signed-out') {
    // The API said yes and then did not know us, so the browser dropped the cookie.
    throw new SessionError(
      'Your browser did not keep the session. Allow cookies for this site and try again.',
    )
  }
  return admission
}
