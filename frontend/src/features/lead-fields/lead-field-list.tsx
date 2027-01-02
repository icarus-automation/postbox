import { useQuery } from '@tanstack/react-query'
import { cn } from 'cn'
import { TableProperties } from 'lucide-react'
import { useState } from 'react'
import { EmptyState } from '@/components/empty-state'
import { ErrorAlert } from '@/components/error-alert'
import { TableCard, TableSkeleton } from '@/components/table-card'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHead,
} from '@/components/ui/table'
import { useIsEditor } from '@/features/auth/admission'
import { FIELD_TYPE_NAMES } from '@/features/fields/fields'
import { SettingsPage } from '@/features/settings/settings-page'
import { errorMessage } from '@/lib/api'
import { STACKED } from '@/lib/stacked-table'
import { AddLeadField } from './add-lead-field'
import { leadFieldsQuery, type LeadField } from './lead-fields'

export function LeadFieldList() {
  const { data: fields, error, refetch } = useQuery(leadFieldsQuery)
  const editor = useIsEditor()
  const [announcement, setAnnouncement] = useState('')

  return (
    <SettingsPage
      title="Lead fields"
      description={
        <>
          <p>
            These fields appear on every lead, in this order. Built-in fields cannot be removed.
          </p>
          {/* Always here, so a screen reader hears it change. Empty, it takes no room. */}
          <p role="status" className="not-empty:mt-1">
            {announcement}
          </p>
        </>
      }
      action={
        // Adding needs to know which keys are taken.
        editor &&
        fields && (
          <AddLeadField
            takenKeys={fields.map((field) => field.key)}
            onAdded={(field) => setAnnouncement(`Added ${field.label}.`)}
          />
        )
      }
    >
      {fields ? (
        <FieldTable fields={fields} />
      ) : error ? (
        <ErrorAlert
          title="Could not load lead fields"
          message={errorMessage(error, 'Could not load lead fields.')}
          onRetry={() => void refetch()}
        />
      ) : (
        <TableSkeleton label="Lead fields" rows={8} />
      )}

      {!editor && (
        <p className="text-sm text-muted-foreground">An owner or admin can add lead fields here.</p>
      )}
    </SettingsPage>
  )
}

function FieldTable({ fields }: { fields: readonly LeadField[] }) {
  if (fields.length === 0) {
    return (
      <EmptyState icon={TableProperties} title="No lead fields yet">
        Add your first field.
      </EmptyState>
    )
  }

  return (
    <>
      <TableCard>
        <Table aria-label="Lead fields" className={STACKED.table}>
          <TableHeader className={STACKED.header}>
            <TableRow>
              <TableHead scope="col">Field</TableHead>
              <TableHead scope="col">Type</TableHead>
              <TableHead scope="col">Required on new leads</TableHead>
              <TableHead scope="col">Key</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className={STACKED.body}>
            {fields.map((field) => (
              <TableRow key={field.id} className={STACKED.row}>
                <TableRowHead className={STACKED.name}>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="break-words">{field.label}</span>
                    {field.isSystem && <Badge variant="neutral">Built-in</Badge>}
                    {field.isReadOnly && <Badge variant="outline">Automatic</Badge>}
                  </span>
                </TableRowHead>
                <TableCell data-label="Type" className={STACKED.cell}>
                  {FIELD_TYPE_NAMES[field.type]}
                </TableCell>
                <TableCell
                  data-label="Required"
                  className={cn(
                    STACKED.cell,
                    'text-muted-foreground',
                    field.isReadOnly && 'stacked:hidden',
                  )}
                >
                  {field.isReadOnly ? (
                    // The API fills it in, so no lead has to arrive with it.
                    <span className="sr-only">Not applicable</span>
                  ) : field.isRequired ? (
                    'Yes'
                  ) : (
                    'No'
                  )}
                </TableCell>
                <TableCell data-label="Key" className={STACKED.cell}>
                  <code className="font-mono text-xs text-muted-foreground">{field.key}</code>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableCard>
      <p className="max-w-xl text-sm text-muted-foreground">
        Keys identify fields in the API and cannot change. Labels can.
      </p>
    </>
  )
}
