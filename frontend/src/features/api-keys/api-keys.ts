import { queryOptions } from '@tanstack/react-query'
import { api } from '@/lib/api'

/** An admin API key as the list shows it, without the key itself. */
export interface ApiKey {
  id: string
  name: string | null
  /** The first characters, to tell keys apart. */
  keyPrefix: string | null
  lastUsedAt: string | null
  revokedAt: string | null
  createdAt: string
}

export const apiKeysQuery = queryOptions({
  queryKey: ['api-keys'],
  queryFn: ({ signal }) => api<ApiKey[]>('/api-keys', { signal }),
})

/**
 * Makes a key. `secret` is the only copy there will ever be, so it comes back apart from what
 * the list keeps. The list's part names each field, so nothing extra gets into the cache.
 */
export async function createApiKey(name: string): Promise<{ apiKey: ApiKey; secret: string }> {
  const created = await api<ApiKey & { key: string }>('/api-keys', {
    method: 'POST',
    body: { name },
  })
  return {
    apiKey: {
      id: created.id,
      name: created.name,
      keyPrefix: created.keyPrefix,
      lastUsedAt: created.lastUsedAt,
      revokedAt: created.revokedAt,
      createdAt: created.createdAt,
    },
    secret: created.key,
  }
}

/** The key stops working at once and stays in the list, marked as revoked. */
export function revokeApiKey(id: string): Promise<ApiKey> {
  return api<ApiKey>(`/api-keys/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
