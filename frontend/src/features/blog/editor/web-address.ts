import { isHttpUrl } from '@/lib/links'

/** The address someone typed, with `https://` when they left it out. Null when it is not one. */
export function webAddress(typed: string): string | null {
  const text = typed.trim()
  if (text === '') return null
  // `mailto:` and the like are not web addresses. `localhost:3000` is, and has a port.
  const hasScheme = /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(text)
  const address = hasScheme ? text : `https://${text}`
  return isHttpUrl(address) ? new URL(address).href : null
}
