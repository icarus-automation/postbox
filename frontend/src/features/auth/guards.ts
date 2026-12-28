import type { QueryClient } from '@tanstack/react-query'
import { redirect } from '@tanstack/react-router'
import { isEditor, readAdmission, type Admitted, type Onboarding } from './admission'

/** Admitted people enter the shell. Onboarding goes to create. Everyone else signs in. */
export async function requireAdmitted(queryClient: QueryClient, href: string): Promise<Admitted> {
  const admission = await readAdmission(queryClient)
  if (admission.phase === 'admitted') return admission
  if (admission.phase === 'onboarding') throw redirect({ to: '/create-organization' })
  throw redirect({ to: '/login', search: { returnUrl: href } })
}

/** Signed-out visitors can open sign in and sign up. A session sends them on. */
export async function requireGuest(queryClient: QueryClient): Promise<void> {
  const admission = await readAdmission(queryClient)
  if (admission.phase === 'admitted') throw redirect({ to: '/leads' })
  if (admission.phase === 'onboarding') throw redirect({ to: '/create-organization' })
}

/** The create screen is the only page an onboarding session can open. */
export async function requireOnboarding(queryClient: QueryClient): Promise<Onboarding> {
  const admission = await readAdmission(queryClient)
  if (admission.phase === 'onboarding') return admission
  throw redirect({ to: admission.phase === 'admitted' ? '/leads' : '/login' })
}

/**
 * For the screens that show keys. It runs inside `requireAdmitted`. A member goes back to
 * Leads before any request for a key is made, which the API would refuse with a 403.
 */
export function requireEditor(admitted: Admitted): void {
  if (!isEditor(admitted.workspace.role)) throw redirect({ to: '/leads' })
}
