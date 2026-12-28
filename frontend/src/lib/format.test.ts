import { describe, expect, it } from 'vitest'
import { formatDate, formatDateTime, formatNumber, formatShortDateTime } from './format'

describe('format', () => {
  it('reads dates and times on a 24-hour clock', () => {
    expect(formatDateTime('2026-09-13T16:40:41.682Z')).toBe('Sep 13, 2026, 16:40')
    expect(formatShortDateTime('2026-09-13T00:05:00.000Z')).toBe('Sep 13, 00:05')
  })

  it('leaves text that is not a date alone', () => {
    expect(formatDate('soon')).toBe('soon')
  })

  it('keeps every decimal', () => {
    expect(formatNumber(1200)).toBe('1,200')
    expect(formatNumber(0.12345)).toBe('0.12345')
  })
})

describe('a bare date west of UTC', () => {
  it('stays on its day', () => {
    // `new Date('2026-10-01')` is still September 30 in New York.
    const zone = process.env.TZ
    process.env.TZ = 'America/New_York'
    try {
      expect(new Date('2026-10-01').getDate()).toBe(30)
      expect(formatDate('2026-10-01')).toBe('Oct 1, 2026')
    } finally {
      process.env.TZ = zone
    }
  })
})
