import { queryOptions } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type SlugPreview = { outcome: 'available' | 'taken'; slug: string } | { outcome: 'invalid' }

export type LogoChange = { kind: 'unchanged' } | { kind: 'clear' } | { kind: 'file'; file: File }

/** Asks whether a workspace URL is free. Not cached, because someone else can take it. */
export function slugPreviewQuery(slug: string) {
  return queryOptions({
    queryKey: ['slug-preview', slug],
    queryFn: ({ signal }) =>
      api<SlugPreview>('/workspaces/slug-preview', { method: 'POST', body: { slug }, signal }),
    gcTime: 0,
  })
}

export async function createWorkspace(input: {
  name: string
  slug: string
  website: string
  logo: File | null
}): Promise<void> {
  const logoHoldKey = input.logo ? await uploadLogo(input.logo) : null
  await api('/workspaces', {
    method: 'POST',
    body: { name: input.name, slug: input.slug, website: input.website || null, logoHoldKey },
  })
}

export async function saveWorkspace(input: {
  name: string
  website: string
  logo: LogoChange
}): Promise<void> {
  const logo =
    input.logo.kind === 'file'
      ? { kind: 'hold', storageKey: await uploadLogo(input.logo.file) }
      : { kind: input.logo.kind }
  await api('/workspaces/profile', {
    method: 'POST',
    body: { name: input.name, website: input.website || null, logo },
  })
}

interface LogoHold {
  uploadUrl: string
  storageKey: string
  headers: Record<string, string>
}

/** Puts the file in storage and returns the key that claims it for a workspace. */
async function uploadLogo(file: File): Promise<string> {
  const hold = await api<LogoHold>('/workspaces/logo-holds', {
    method: 'POST',
    body: { contentType: file.type, byteSize: file.size },
  })

  // Storage is another service. The signed URL is the permission, so the cookie stays here.
  const uploaded = await fetch(hold.uploadUrl, {
    method: 'PUT',
    headers: hold.headers,
    body: file,
    credentials: 'omit',
  }).catch(() => null)
  if (!uploaded?.ok) {
    throw new Error('The logo did not upload. Try again, or remove the logo and add it later.')
  }
  return hold.storageKey
}
