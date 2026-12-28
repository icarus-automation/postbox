const TIME: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }

const DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const DATE_TIME = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  ...TIME,
})
const SHORT_DATE_TIME = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  ...TIME,
})
// The default drops everything past three decimals, which would misreport a small value.
const NUMBER = new Intl.NumberFormat('en-US', { maximumFractionDigits: 20 })

/**
 * Parses a date the API sent. A bare `YYYY-MM-DD` means that day wherever the reader is, but
 * `new Date` takes it as midnight UTC, which is the day before in the Americas.
 */
function parseDate(value: string): Date | null {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  const date = day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function formatWith(format: Intl.DateTimeFormat, value: string): string {
  const date = parseDate(value)
  return date ? format.format(date) : value
}

/** `Oct 1, 2026`. Text that is not a date comes back unchanged. */
export const formatDate = (value: string) => formatWith(DATE, value)
/** `Oct 1, 2026, 16:40` */
export const formatDateTime = (value: string) => formatWith(DATE_TIME, value)
/** `Oct 1, 16:40` */
export const formatShortDateTime = (value: string) => formatWith(SHORT_DATE_TIME, value)
export const formatNumber = (value: number) => NUMBER.format(value)
