const HOME = '/leads'

/**
 * Where to go after signing in. Only a path inside this app is followed. Anything else in
 * the query string would let a link to our sign-in page send people to another site.
 */
export function safeReturnUrl(value: string | undefined): string {
  if (!isLocalPath(value)) return HOME

  try {
    // The browser's parser has the last word. It reads `/\evil.com` as another site, drops
    // tabs and line breaks, and resolves `/..//evil.com` to `//evil.com`.
    const url = new URL(value, window.location.origin)
    const path = url.pathname + url.search + url.hash
    return url.origin === window.location.origin && isLocalPath(path) ? path : HOME
  } catch {
    return HOME
  }
}

function isLocalPath(value: string | undefined): value is string {
  return !!value && value.startsWith('/') && !value.startsWith('//')
}
