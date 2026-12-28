import { QueryClient } from '@tanstack/react-query'
import { ApiError } from './api'

/** Failures that often pass on their own. Anything else is an answer, so it is not retried. */
function isTransient(error: unknown): boolean {
  return error instanceof ApiError && [0, 502, 503, 504].includes(error.status)
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: (failures, error) => failures < 1 && isTransient(error),
      },
    },
  })
}
