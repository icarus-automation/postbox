import { useQuery } from '@tanstack/react-query'
import { getRouteApi, Link, Navigate } from '@tanstack/react-router'
import { Inbox, TableProperties } from 'lucide-react'
import { EmptyState } from '@/components/empty-state'
import { ErrorAlert } from '@/components/error-alert'
import { Page, PageHeader } from '@/components/page'
import { Pagination } from '@/components/pagination'
import { TableCard, TableSkeleton } from '@/components/table-card'
import { titleField } from '@/features/fields/fields'
import { leadFieldsQuery } from '@/features/lead-fields/lead-fields'
import { errorMessage } from '@/lib/api'
import { pageParam } from '@/lib/search-params'
import { ColumnPicker } from './column-picker'
import { useLeadColumns } from './lead-columns'
import { StatusFilter, ViewFilter } from './lead-filters'
import { LeadTable } from './lead-table'
import { defaultColumnKeys, STATUS_KEY, statusLabel, WHY_LEAD_KEY } from './leads'
import { leadsPageQuery } from './leads-api'
import { DEFAULT_VIEW, VIEW_CHANNEL, type LeadView } from './leads-search'

const route = getRouteApi('/_app/leads/')

export function LeadList() {
  const search = route.useSearch()
  const view = search.view ?? DEFAULT_VIEW
  const page = search.page ?? 1
  const archived = search.archived === true

  const fieldsRead = useQuery(leadFieldsQuery)
  const fields = fieldsRead.data ?? []
  const statusField = fields.find((field) => field.key === STATUS_KEY)
  // A status the field does not offer is no filter. Only the definitions can tell.
  const status =
    search.status && statusField?.options.includes(search.status) ? search.status : null

  const leadsRead = useQuery({
    ...leadsPageQuery({ page, archived, status, channel: VIEW_CHANNEL[view] }),
    // With a status in the URL, wait to learn whether it exists instead of asking twice.
    enabled: !search.status || fieldsRead.data !== undefined,
  })
  const leads = leadsRead.data

  // A form lead has no reason to show, and Inbound is the website form's view.
  const viewFields =
    view === 'inbound' ? fields.filter((field) => field.key !== WHY_LEAD_KEY) : fields
  const nameField = titleField(fields)
  const shown = useLeadColumns() ?? defaultColumnKeys(viewFields)
  const columns = viewFields.filter((field) => field === nameField || shown.includes(field.key))

  // Shown only when there is nothing better on screen. A failed refresh keeps the list.
  const error =
    (fieldsRead.data ? null : fieldsRead.error) ?? (leadsRead.data ? null : leadsRead.error)

  function retry() {
    if (fieldsRead.isError) void fieldsRead.refetch()
    if (leadsRead.isError) void leadsRead.refetch()
  }

  function content() {
    if (error) {
      return (
        <ErrorAlert
          title="Could not load leads"
          message={errorMessage(error, 'Could not load leads.')}
          onRetry={retry}
        />
      )
    }
    if (!fieldsRead.data || !leads) return <TableSkeleton label="Leads" rows={8} />

    if (page > leads.meta.lastPage) {
      // The list got shorter, or the link is old. An empty page would say there are no leads.
      return (
        <Navigate
          to="/leads"
          search={{ ...search, page: pageParam(leads.meta.lastPage) }}
          replace
        />
      )
    }
    if (columns.length === 0) {
      return (
        <EmptyState icon={TableProperties} title="No lead fields">
          Add fields in <Link to="/settings/lead-fields">Lead fields</Link> to build this table.
        </EmptyState>
      )
    }
    if (leads.data.length === 0) {
      const { title, text } = emptyCopy({ archived, status, view })
      return (
        <EmptyState icon={Inbox} title={title}>
          {text}
        </EmptyState>
      )
    }
    return (
      <TableCard>
        <LeadTable
          leads={leads.data}
          fields={fields}
          columns={columns}
          nameField={nameField}
          search={search}
        />
        <Pagination meta={leads.meta} />
      </TableCard>
    )
  }

  return (
    <Page>
      <PageHeader
        title={
          <>
            Leads{' '}
            {leads && (
              <span className="font-normal text-muted-foreground tabular-nums">
                ({leads.meta.total})
              </span>
            )}
          </>
        }
        description="People who wrote in through your website, and the ones your agents found."
        action={<ViewFilter search={search} />}
      />

      <div className="grid grid-cols-1 gap-4">
        <div className="flex items-start justify-between gap-3">
          {statusField ? (
            <StatusFilter
              search={search}
              status={status}
              options={statusField.options}
              label={statusField.label}
            />
          ) : (
            <span />
          )}
          <ColumnPicker fields={viewFields} nameField={nameField} />
        </div>

        {content()}
      </div>
    </Page>
  )
}

/** Says why the list is empty and what would fill it. */
function emptyCopy({
  archived,
  status,
  view,
}: {
  archived: boolean
  status: string | null
  view: LeadView
}): { title: string; text: string } {
  if (archived) return { title: 'No archived leads', text: 'Archived leads appear here.' }
  if (status) {
    return {
      title: 'No leads with this status',
      text:
        status === 'new'
          ? 'New leads appear here until their status changes.'
          : `Set a lead's status to ${statusLabel(status)} to see it here.`,
    }
  }
  switch (view) {
    case 'inbound':
      return {
        title: 'No inbound leads yet',
        text: 'Leads from your website forms appear here, newest first.',
      }
    case 'prospects':
      return {
        title: 'No prospects yet',
        text: 'Leads your agents find appear here, newest first.',
      }
    case 'all':
      return { title: 'No leads yet', text: 'New leads appear here, newest first.' }
  }
}
