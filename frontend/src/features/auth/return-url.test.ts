import { describe, expect, it } from 'vitest'
import { safeReturnUrl } from './return-url'

describe('safeReturnUrl', () => {
  it.each(['/leads/abc123', '/leads?status=new&page=2', '/settings#top'])('follows %s', (url) => {
    expect(safeReturnUrl(url)).toBe(url)
  })

  it.each([
    undefined,
    '',
    'leads',
    'https://evil.test/leads',
    'javascript:alert(1)',
    '//evil.test',
    // Browsers read a backslash as a slash, and drop tabs and line breaks.
    '/\\evil.test',
    '/\t/evil.test',
    '/\n/evil.test',
    // This resolves to `//evil.test`.
    '/..//evil.test',
  ])('goes to Leads instead of %j', (url) => {
    expect(safeReturnUrl(url)).toBe('/leads')
  })
})
