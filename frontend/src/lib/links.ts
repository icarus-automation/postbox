/**
 * True for a value that is safe to put in an href. The platform's parser decides, because a
 * check on the first characters would let `https://` through.
 */
export function isHttpUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false
  try {
    const { protocol } = new URL(value.trim())
    return protocol === 'http:' || protocol === 'https:'
  } catch {
    return false
  }
}

/** The site a link goes to, so a control can name it instead of saying "Open". */
export function linkHost(value: string): string {
  try {
    return new URL(value.trim()).hostname.replace(/^www\./, '')
  } catch {
    return value
  }
}
