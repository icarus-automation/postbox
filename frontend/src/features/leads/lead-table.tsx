import { Link } from '@tanstack/react-router'
import { cn } from 'cn'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { FieldType } from '@/features/fields/fields'
import type { LeadField } from '@/features/lead-fields/lead-fields'
import { STACKED } from '@/lib/stacked-table'
import { LeadChannelBadge } from './lead-badges'
import { LeadFieldValue } from './lead-field-value'
import { isEmptyValue, leadTitle, type Lead } from './leads'
import type { LeadsSearch } from './leads-search'

/** Long text wraps and numbers line up on the right. */
const CELL_CLASSES: Partial<Record<FieldType, string>> = {
  text: 'min-w-40 max-w-60 wrap-anywhere whitespace-normal',
  long_text: 'min-w-64 max-w-80 wrap-anywhere whitespace-normal',
  number: 'text-right tabular-nums',
  date: 'text-muted-foreground',
  datetime: 'text-muted-foreground tabular-nums',
}

interface LeadTableProps {
  leads: readonly Lead[]
  /** Every field, which decides what a lead is called. */
  fields: readonly LeadField[]
  columns: readonly LeadField[]
  nameField: LeadField | null
  /** Goes along to the lead, so its "Back to leads" returns to this list. */
  search: LeadsSearch
}

/**
 * One row for each lead. Where the columns do not fit, `stacked` turns each row into a small
 * list with its labels beside the values, and the whole row opens the lead.
 */
export function LeadTable({ leads, fields, columns, nameField, search }: LeadTableProps) {
  return (
    <Table aria-label="Leads" className={STACKED.table}>
      <TableHeader className={STACKED.header}>
        <TableRow>
          {columns.map((column) => (
            <TableHead
              key={column.id}
              scope="col"
              className={cn(column.type === 'number' && 'text-right')}
            >
              {column.label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody className={STACKED.body}>
        {leads.map((lead) => {
          const title = leadTitle(lead, fields)
          return (
            <TableRow key={lead.id} className={STACKED.row}>
              {columns.map((column) => {
                if (column === nameField) {
                  return (
                    // The link covers the whole cell, so a click anywhere in it opens the lead.
                    <TableCell
                      key={column.id}
                      className={cn(
                        STACKED.name,
                        'group/lead relative max-w-72 min-w-44 whitespace-normal stacked:static',
                      )}
                    >
                      <Link
                        to="/leads/$id"
                        params={{ id: lead.id }}
                        search={search}
                        className="font-medium wrap-anywhere underline-offset-4 outline-none group-hover/lead:underline after:absolute after:inset-0 focus-visible:underline focus-visible:after:ring-2 focus-visible:after:ring-ring focus-visible:after:ring-inset"
                      >
                        {title}
                      </Link>
                      <div className="mt-1">
                        <LeadChannelBadge channel={lead.channel} nowInbound={lead.nowInbound} />
                      </div>
                    </TableCell>
                  )
                }

                const value = lead.values[column.key] ?? null
                return (
                  <TableCell
                    key={column.id}
                    data-label={column.label}
                    className={cn(STACKED.cell, isEmptyValue(value) && 'stacked:hidden')}
                  >
                    <div
                      className={cn(
                        CELL_CLASSES[column.type],
                        'stacked:max-w-none stacked:min-w-0 stacked:text-left',
                        // Above the link that covers the row, so this one still opens.
                        column.type === 'url' && 'stacked:relative stacked:z-10 stacked:w-fit',
                      )}
                    >
                      <LeadFieldValue field={column} value={value} cellOf={title} />
                    </div>
                  </TableCell>
                )
              })}
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
