import { ExternalLink } from 'lucide-react'
import { isRetiredOption } from '@/features/fields/field-values'
import type { FieldValue } from '@/features/fields/fields'
import type { LeadField } from '@/features/lead-fields/lead-fields'
import { formatDate, formatDateTime, formatNumber, formatShortDateTime } from '@/lib/format'
import { isHttpUrl, linkHost } from '@/lib/links'
import { LeadStatusBadge } from './lead-badges'
import { isEmptyValue, STATUS_KEY } from './leads'

interface LeadFieldValueProps {
  field: LeadField
  value: FieldValue
  /** Set in a table cell, where space is short. It names the lead for a link out of the row. */
  cellOf?: string
}

/** One value, formatted for its field's type. */
export function LeadFieldValue({ field, value, cellOf }: LeadFieldValueProps) {
  const inCell = cellOf !== undefined

  if (isEmptyValue(value)) {
    return inCell ? null : <span className="text-muted-foreground">Not set</span>
  }

  switch (field.type) {
    case 'long_text':
      return <p className={inCell ? 'line-clamp-2' : 'break-words whitespace-pre-line'}>{value}</p>
    case 'number':
      return typeof value === 'number' ? formatNumber(value) : value
    case 'boolean':
      return value === true ? 'Yes' : 'No'
    case 'date':
      return typeof value === 'string' ? formatDate(value) : value
    case 'datetime':
      if (typeof value !== 'string') return value
      return inCell ? formatShortDateTime(value) : formatDateTime(value)
    case 'select':
      if (field.key === STATUS_KEY) return <LeadStatusBadge status={String(value)} />
      return (
        <>
          {value}
          {isRetiredOption(field, value) && (
            <span className="text-xs text-muted-foreground"> (retired)</span>
          )}
        </>
      )
    case 'url':
      if (!isHttpUrl(value)) return value
      return (
        <a
          href={value}
          target="_blank"
          rel="noopener noreferrer"
          // A long address is cut off after two lines.
          title={value}
          className="inline-flex items-start gap-1 break-all underline decoration-muted-foreground/40 underline-offset-4 hover:decoration-foreground"
        >
          {/* A cell has no room for the whole link, so it names the site. */}
          <span className="line-clamp-2">{inCell ? linkHost(value) : value}</span>
          <ExternalLink
            aria-hidden="true"
            className="mt-1 size-3.5 shrink-0 text-muted-foreground"
          />{' '}
          <span className="sr-only">
            {inCell && `${field.label} for ${cellOf} `}(opens in a new tab)
          </span>
        </a>
      )
    default:
      return inCell ? value : <span className="break-words">{value}</span>
  }
}
