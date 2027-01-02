import { queryOptions } from '@tanstack/react-query'
import { api } from '@/lib/api'

/** The one key a website uses to read published content and send leads. */
export interface IntegrationKey {
  key: string
}

export const integrationKeyQuery = queryOptions({
  queryKey: ['integration-key'],
  queryFn: ({ signal }) => api<IntegrationKey>('/integration-key', { signal }),
})

/** Makes a new key. The old one, if there was one, stops working at once. */
export function rotateIntegrationKey(): Promise<IntegrationKey> {
  return api<IntegrationKey>('/integration-key/rotate', { method: 'POST', body: {} })
}
