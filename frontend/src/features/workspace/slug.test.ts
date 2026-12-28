import { describe, expect, it } from 'vitest'
import { claimableSlug } from './slug'

describe('claimableSlug', () => {
  it.each([
    ['Acme Inc', 'acme-inc'],
    ['  --Acme & Sons!-- ', 'acme-sons'],
    ['!!!', ''],
    // Cut at 40 characters, and never left ending in a hyphen.
    [`${'a'.repeat(39)} b`, 'a'.repeat(39)],
  ])('turns %j into %j', (name, slug) => {
    expect(claimableSlug(name)).toBe(slug)
  })
})
