import { queryOptions, useQuery, type QueryClient } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { api } from '@/lib/api'

export type MemberRole = 'owner' | 'admin' | 'member'

export interface User {
  id: string
  name: string
  email: string
}

export interface Workspace {
  id: string
  name: string
  slug: string
  website: string | null
  logoUrl: string | null
  role: MemberRole
}

/** What to call a workspace that may have no name yet. */
export function workspaceName(workspace: Workspace): string {
  return workspace.name || 'Postbox'
}

interface SignedIn {
  user: User
  /** `open` while the account has no password, such as one made through Google. */
  password: 'open' | 'sealed'
  /** What comes before the slug in a workspace URL, such as `handshakes.cards/`. */
  workspaceUrlPrefix: string
}

export interface Onboarding extends SignedIn {
  phase: 'onboarding'
}

export interface Admitted extends SignedIn {
  phase: 'admitted'
  workspace: Workspace
}

/** Who is here, and how far in they may go. The API decides it from the session cookie. */
export type Admission = { phase: 'signed-out' } | Onboarding | Admitted

export const SIGNED_OUT: Admission = { phase: 'signed-out' }

/** Read once per page load. Everything that changes it writes the new answer here. */
export const admissionQuery = queryOptions({
  queryKey: ['admission'],
  queryFn: ({ signal }) => api<Admission>('/workspaces/admission', { signal }),
  staleTime: Infinity,
  gcTime: Infinity,
})

/**
 * The admission the guards decide on. A read that fails counts as signed out, but nothing is
 * cached, so the next navigation asks again.
 */
export async function readAdmission(queryClient: QueryClient): Promise<Admission> {
  try {
    return await queryClient.query({ ...admissionQuery, staleTime: 'static' })
  } catch {
    return SIGNED_OUT
  }
}

/** Reads admission again after a write that changed the person's phase or workspace. */
export function refreshAdmission(queryClient: QueryClient): Promise<Admission> {
  return queryClient.query({ ...admissionQuery, staleTime: 0 })
}

/** Owners and admins manage keys, terms and the organization. Members work leads. */
export function isEditor(role: MemberRole): boolean {
  return role === 'owner' || role === 'admin'
}

/** The API checks the same roles, which are the ones that can publish. */
const POST_DELETERS: readonly MemberRole[] = ['owner', 'admin', 'member']

const appRoute = getRouteApi('/_app')

/** The signed-in person and their workspace, for any screen inside the app shell. */
export function useAdmitted(): Admitted {
  const { admitted } = appRoute.useRouteContext()
  const { data } = useQuery(admissionQuery)
  // Signing out empties the cache a moment before the shell goes away. Until it does, the
  // answer that let the person in still holds.
  return data?.phase === 'admitted' ? data : admitted
}

export function useIsEditor(): boolean {
  return isEditor(useAdmitted().workspace.role)
}

export function useCanDeletePosts(): boolean {
  return POST_DELETERS.includes(useAdmitted().workspace.role)
}
