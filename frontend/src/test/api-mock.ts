import { vi } from 'vitest'
import { API_BASE_URL } from '@/lib/env'

export interface RecordedRequest {
  method: string
  /** Below the API's base URL, or the whole URL for any other host. */
  path: string
  search: URLSearchParams
  body: unknown
  credentials: RequestCredentials | undefined
  headers: Headers
}

type Reply = (request: RecordedRequest) => Response | Promise<Response>

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

/** An API that answers from `routes`, keyed by method and path. Anything else is a 404. */
export function mockApi(routes: Record<string, unknown> = {}) {
  const table = new Map(Object.entries(routes))
  const requests: RecordedRequest[] = []

  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL | Request, init: RequestInit = {}) => {
      const url = new URL(input instanceof Request ? input.url : input)
      const base = new URL(API_BASE_URL)
      const inApi = url.origin === base.origin && url.pathname.startsWith(base.pathname)
      const request: RecordedRequest = {
        method: init.method ?? 'GET',
        path: inApi ? url.pathname.slice(base.pathname.length) : url.origin + url.pathname,
        search: url.searchParams,
        body: typeof init.body === 'string' ? JSON.parse(init.body) : init.body,
        credentials: init.credentials,
        headers: new Headers(init.headers),
      }
      requests.push(request)

      const reply = table.get(`${request.method} ${request.path}`)
      if (reply === undefined) {
        return json({ statusCode: 404, message: `No mock for ${request.path}` }, 404)
      }
      return typeof reply === 'function' ? (reply as Reply)(request) : json(reply)
    }),
  )

  return {
    requests,
    /** Every request to one route, oldest first. */
    to: (route: string) => requests.filter(({ method, path }) => `${method} ${path}` === route),
    /** Changes an answer. A function gets the request and returns a Response. */
    on(route: string, reply: unknown) {
      table.set(route, reply)
    },
  }
}

/** A promise that a test settles when it is ready. */
export function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((settle) => {
    resolve = settle
  })
  return { promise, resolve }
}
