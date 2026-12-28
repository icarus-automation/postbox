/**
 * Plain query strings. The router's own format reads values as JSON, which would turn
 * `?status=1` into a number and quote text that looks like one. Here every value arrives as
 * the text in the URL, and each route's `validateSearch` decides what it means.
 */
export function parseSearch(search: string): Record<string, unknown> {
  return Object.fromEntries(new URLSearchParams(search))
}

export function stringifySearch(search: Record<string, unknown>): string {
  const query = new URLSearchParams()
  for (const [name, value] of Object.entries(search)) {
    const text = textParam(value)
    if (text !== undefined) query.set(name, text)
  }
  return query.size > 0 ? `?${query}` : ''
}

/** A search value as text, or undefined when it is missing, empty or not a plain value. */
export function textParam(value: unknown): string | undefined {
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  return typeof value === 'string' && value !== '' ? value : undefined
}

/** Page 1 is the default, so the URL leaves it out. */
export function pageParam(page: number): number | undefined {
  return page > 1 ? page : undefined
}
