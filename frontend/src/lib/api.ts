import { API_BASE_URL } from './env'

/** A request the API refused, or one that never reached it (`status` 0). */
export class ApiError extends Error {
  override readonly name = 'ApiError'

  constructor(
    readonly status: number,
    readonly body: unknown = null,
  ) {
    super(`API request failed with status ${status}`)
  }

  /** Better Auth's error code, such as `USER_ALREADY_EXISTS`. The other routes send none. */
  get code(): string | null {
    const code = (this.body as { code?: unknown } | null)?.code
    return typeof code === 'string' ? code : null
  }

  /**
   * What the API said, one entry per problem. Most routes answer
   * `{ statusCode, message, error }`, where `message` is a string or a list of validation
   * lines. Better Auth answers `{ message, code }`.
   */
  get messages(): string[] {
    const message = (this.body as { message?: unknown } | null)?.message
    const lines = Array.isArray(message) ? message : [message]
    return lines.filter((line): line is string => typeof line === 'string' && line !== '')
  }
}

export interface ApiRequest {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  /** Query string values. Undefined and null ones are left out. */
  params?: Record<string, string | number | boolean | null | undefined>
  signal?: AbortSignal
}

let handleUnauthorized: (() => void) | null = null

/** Sets what happens when the API says the session is gone. The app sets it once. */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  handleUnauthorized = handler
}

/**
 * Calls the API. The session is an HTTP-only cookie on the API's origin, so each request
 * opts in to sending it. Nothing else in the app sends credentials.
 */
export async function api<T>(
  path: string,
  { method = 'GET', body, params, signal }: ApiRequest = {},
): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}${queryString(params)}`, {
      method,
      credentials: 'include',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (signal?.aborted) throw error
    throw new ApiError(0)
  }

  if (!response.ok) {
    // A 401 on an /auth/ route is about the credentials someone typed, so the form shows it.
    if (response.status === 401 && !path.startsWith('/auth/')) handleUnauthorized?.()
    throw new ApiError(response.status, await response.json().catch(() => null))
  }

  const text = await response.text()
  if (text === '') return null as T
  try {
    return JSON.parse(text) as T
  } catch {
    // A page instead of JSON, which means the base URL points at something else.
    throw new ApiError(0)
  }
}

function queryString(params: ApiRequest['params']): string {
  const query = new URLSearchParams()
  for (const [name, value] of Object.entries(params ?? {})) {
    if (value !== undefined && value !== null) query.set(name, String(value))
  }
  return query.size > 0 ? `?${query}` : ''
}

/** One line worth showing a person, or `fallback` when the API gave no reason. */
export function errorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) return fallback
  if (error.status === 0) {
    return 'Cannot reach the API. Check that it is running and that this origin is allowed.'
  }
  return error.messages.join('. ') || fallback
}

/** Like `errorMessage`, but an error the app threw itself speaks for itself. */
export function shownError(error: unknown, fallback: string): string {
  if (error instanceof Error && !(error instanceof ApiError) && error.message) return error.message
  return errorMessage(error, fallback)
}

export function hasStatus(error: unknown, status: number): error is ApiError {
  return error instanceof ApiError && error.status === status
}
