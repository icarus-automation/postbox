import { cn } from 'cn'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { titleField, type FieldValue } from '@/features/fields/fields'
import type { LeadField } from '@/features/lead-fields/lead-fields'
import { formatDateTime } from '@/lib/format'
import { LeadChannelBadge, LeadStatusOption } from './lead-badges'
import { LeadFieldValue } from './lead-field-value'
import { isEmptyValue, STATUS_KEY, type Lead } from './leads'

/**
 * Long text shorter than this is a word or two. It reads as a row in the details, not as a
 * passage with a heading to itself.
 */
const PASSAGE_MIN_LENGTH = 24

function isPassage(field: LeadField, value: FieldValue | undefined): value is string {
  return (
    field.type === 'long_text' &&
    typeof value === 'string' &&
    (value.trim().length >= PASSAGE_MIN_LENGTH || value.includes('\n'))
  )
}

interface LeadRecordProps {
  lead: Lead
  /** The fields that apply to this lead, in order. */
  fields: readonly LeadField[]
  status: string | null
  onStatusChange: (status: string) => void
}

/** A lead to read: its passages, what the person sent later, and its details at the side. */
export function LeadRecord({ lead, fields, status, onStatusChange }: LeadRecordProps) {
  const [showEmpty, setShowEmpty] = useState(false)
  const id = useId()

  const statusField = fields.find((field) => field.key === STATUS_KEY)
  const title = titleField(fields)
  const passages = fields.filter((field) => isPassage(field, lead.values[field.key]))
  const empty = fields.filter((field) => !field.isReadOnly && isEmptyValue(lead.values[field.key]))
  const details = fields.filter((field) => {
    if (empty.includes(field)) return showEmpty
    const value = lead.values[field.key]
    return (
      field.key !== STATUS_KEY &&
      field.id !== title?.id &&
      !passages.includes(field) &&
      !isEmptyValue(value)
    )
  })

  const hasStory = passages.length > 0 || lead.submissions.length > 0

  return (
    <div
      className={cn(
        'grid grid-cols-1 items-start gap-6',
        hasStory && 'lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]',
      )}
    >
      {hasStory && (
        <div className="grid min-w-0 grid-cols-1 gap-6">
          {passages.map((field) => (
            <section key={field.id} aria-labelledby={`${id}-${field.key}`}>
              <Card className="gap-2">
                <CardHeader>
                  <CardTitle>
                    <h2 id={`${id}-${field.key}`}>{field.label}</h2>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="leading-6 break-words whitespace-pre-line">
                    {lead.values[field.key]}
                  </p>
                </CardContent>
              </Card>
            </section>
          ))}
          {lead.submissions.length > 0 && <Submissions lead={lead} fields={fields} />}
        </div>
      )}

      <aside
        aria-labelledby={`${id}-details`}
        className={cn('min-w-0', !hasStory && 'w-full max-w-2xl')}
      >
        <Card>
          <CardHeader>
            <CardTitle>
              <h2 id={`${id}-details`}>Details</h2>
            </CardTitle>
          </CardHeader>

          <CardContent className="gap-5">
            {statusField && status !== null && (
              <div className="grid grid-cols-1 gap-2 border-b pb-5">
                <label htmlFor={`${id}-status`} className="text-muted-foreground">
                  {statusField.label}
                </label>
                <Select value={status} onValueChange={onStatusChange}>
                  <SelectTrigger id={`${id}-status`} className="w-full">
                    <SelectValue>
                      <LeadStatusOption status={status} />
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent position="popper">
                    {statusField.options.map((option) => (
                      <SelectItem key={option} value={option}>
                        <LeadStatusOption status={option} />
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <dl id={`${id}-values`} className="grid grid-cols-1 gap-3.5">
              {details.map((field) => (
                <div
                  key={field.id}
                  className="grid grid-cols-[6.5rem_minmax(0,1fr)] items-baseline gap-3"
                >
                  <dt className="break-words text-muted-foreground">{field.label}</dt>
                  <dd className="min-w-0 wrap-anywhere">
                    <LeadFieldValue field={field} value={lead.values[field.key] ?? null} />
                  </dd>
                </div>
              ))}
            </dl>
          </CardContent>

          {empty.length > 0 && (
            <CardFooter className="flex-wrap justify-between gap-x-3 gap-y-1 border-t py-2.5! text-muted-foreground">
              <p>
                {empty.length} {empty.length === 1 ? 'field is' : 'fields are'} empty.
              </p>
              <Button
                variant="ghost"
                size="sm"
                className="-me-2.5"
                aria-expanded={showEmpty}
                aria-controls={`${id}-values`}
                onClick={() => setShowEmpty(!showEmpty)}
              >
                {showEmpty ? 'Hide empty fields' : 'Show empty fields'}
              </Button>
            </CardFooter>
          )}
        </Card>
      </aside>
    </div>
  )
}

/** What the same person sent later, matched by email or phone. Oldest first. */
function Submissions({ lead, fields }: Pick<LeadRecordProps, 'lead' | 'fields'>) {
  const headingId = useId()

  return (
    <section aria-labelledby={headingId}>
      <Card className="gap-4">
        <CardHeader>
          <CardTitle>
            <h2 id={headingId}>Later submissions</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="grid grid-cols-1 divide-y">
            {lead.submissions.map((submission) => (
              <li key={submission.id} className="grid grid-cols-1 gap-3 py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <LeadChannelBadge channel={submission.channel} />
                  <time dateTime={submission.createdAt}>
                    {formatDateTime(submission.createdAt)}
                  </time>
                </div>
                {fields
                  .filter(
                    (field) => field.type === 'long_text' && !isBlank(submission.values[field.key]),
                  )
                  .map((field) => (
                    <div key={field.id}>
                      <h3 className="text-muted-foreground">{field.label}</h3>
                      <p className="mt-1 leading-6 break-words whitespace-pre-line">
                        {submission.values[field.key]}
                      </p>
                    </div>
                  ))}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </section>
  )
}

function isBlank(value: FieldValue | undefined): boolean {
  return String(value ?? '').trim() === ''
}
