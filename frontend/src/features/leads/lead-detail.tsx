import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { Archive, ArchiveRestore, ExternalLink, Pencil, SearchX } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { EmptyState } from '@/components/empty-state'
import { ErrorAlert } from '@/components/error-alert'
import { BackLink, Page, PageHeader } from '@/components/page'
import { PendingButton } from '@/components/pending-button'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { leadFieldsQuery, type LeadField } from '@/features/lead-fields/lead-fields'
import { errorMessage, hasStatus } from '@/lib/api'
import { formatDateTime } from '@/lib/format'
import { isHttpUrl, linkHost } from '@/lib/links'
import { LeadChannelBadge, LeadStatusBadge } from './lead-badges'
import { LeadEditForm } from './lead-edit-form'
import { LeadRecord } from './lead-record'
import { fieldsFor, leadTitle, type Lead } from './leads'
import { leadQuery, saveLeadArchived } from './leads-api'
import { useLeadStatus } from './use-lead-status'

const route = getRouteApi('/_app/leads/$id')

export function LeadDetail() {
  const { id } = route.useParams()
  const search = route.useSearch()

  return (
    <Page>
      {/* Carries the list's filters and page, so it returns to the same list. */}
      <BackLink to="/leads" search={search}>
        Back to leads
      </BackLink>
      {/* The key drops an open form and any error when the page moves to another lead. */}
      <LeadLoader key={id} id={id} />
    </Page>
  )
}

function LeadLoader({ id }: { id: string }) {
  const leadRead = useQuery(leadQuery(id))
  const fieldsRead = useQuery(leadFieldsQuery)

  if (hasStatus(leadRead.error, 404)) {
    return (
      <EmptyState as="h1" icon={SearchX} title="Lead not found">
        It was deleted, or it belongs to another organization.
      </EmptyState>
    )
  }

  if (leadRead.data && fieldsRead.data) {
    return <LeadView lead={leadRead.data} allFields={fieldsRead.data} />
  }

  const error = leadRead.error ?? fieldsRead.error
  if (error) {
    return (
      <ErrorAlert
        title="Could not load this lead"
        message={errorMessage(error, 'Could not load this lead.')}
        onRetry={() => {
          if (leadRead.isError) void leadRead.refetch()
          if (fieldsRead.isError) void fieldsRead.refetch()
        }}
      />
    )
  }

  return (
    <div role="status" className="grid grid-cols-1 gap-6">
      <span className="sr-only">Loading the lead</span>
      <div className="grid gap-3">
        <Skeleton className="h-8 w-64 max-w-full" />
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </div>
  )
}

function LeadView({ lead, allFields }: { lead: Lead; allFields: readonly LeadField[] }) {
  const { status, error: statusError, changeStatus } = useLeadStatus(lead)
  const { archiveButton, archiving, archiveError, setArchived } = useArchive(lead)
  const [editing, setEditing] = useState(false)
  const editButton = useRef<HTMLButtonElement>(null)
  const wasEditing = useRef(false)

  // The form had focus and is gone, so focus returns to the button that opened it.
  useEffect(() => {
    if (wasEditing.current && !editing) editButton.current?.focus()
    wasEditing.current = editing
  }, [editing])

  const fields = fieldsFor(lead, allFields)
  const writable = fields.filter((field) => !field.isReadOnly)
  const title = leadTitle(lead, allFields)

  return (
    <>
      {lead.isArchived && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/50 py-2.5 ps-4 pe-2.5">
          <p className="flex items-center gap-2 text-sm">
            <Archive aria-hidden="true" className="size-4 text-muted-foreground" />
            This lead is archived.
          </p>
          <PendingButton
            ref={archiveButton}
            variant="outline"
            size="sm"
            pending={archiving}
            pendingLabel="Restoring the lead"
            onClick={() => void setArchived(false)}
          >
            {!archiving && <ArchiveRestore aria-hidden="true" />}
            {archiving ? 'Restoring' : 'Restore'}
          </PendingButton>
        </div>
      )}

      <PageHeader
        title={title}
        description={
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            {status !== null && <LeadStatusBadge status={status} />}
            <LeadChannelBadge channel={lead.channel} nowInbound={lead.nowInbound} />
          </div>
        }
        action={
          <>
            <PrimaryLink lead={lead} fields={fields} />
            {!editing && writable.length > 0 && (
              <Button ref={editButton} variant="outline" onClick={() => setEditing(true)}>
                <Pencil aria-hidden="true" />
                Edit
              </Button>
            )}
            {!lead.isArchived && (
              <ArchiveDialog
                buttonRef={archiveButton}
                title={title}
                pending={archiving}
                onConfirm={() => void setArchived(true)}
              />
            )}
          </>
        }
      />

      {statusError && <ErrorAlert title="Status not saved" message={statusError} />}
      {archiveError && <ErrorAlert title={archiveError.title} message={archiveError.message} />}

      {editing ? (
        <LeadEditForm lead={lead} fields={writable} onClose={() => setEditing(false)} />
      ) : (
        <>
          <LeadRecord
            lead={lead}
            fields={fields}
            status={status}
            onStatusChange={(next) => void changeStatus(next)}
          />
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span>Updated {formatDateTime(lead.updatedAt)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono break-all">{lead.id}</span>
          </p>
        </>
      )}
    </>
  )
}

/** Archiving and restoring, with focus kept on whichever button is left. */
function useArchive(lead: Lead) {
  const queryClient = useQueryClient()
  const archiveButton = useRef<HTMLButtonElement>(null)
  const moveFocus = useRef(false)
  const [archiving, setArchiving] = useState(false)
  const [archiveError, setArchiveError] = useState<{ title: string; message: string } | null>(null)

  // The button that was pressed is gone once the lead moves, and its opposite takes over.
  useEffect(() => {
    if (moveFocus.current) archiveButton.current?.focus()
    moveFocus.current = false
  }, [lead.isArchived])

  async function setArchived(isArchived: boolean) {
    setArchiving(true)
    setArchiveError(null)
    moveFocus.current = true
    try {
      await saveLeadArchived(queryClient, lead.id, isArchived)
    } catch (cause) {
      moveFocus.current = false
      setArchiveError(
        isArchived
          ? {
              title: 'Could not archive',
              message: errorMessage(cause, 'Could not archive this lead. Try again.'),
            }
          : {
              title: 'Could not restore',
              message: errorMessage(cause, 'Could not restore this lead. Try again.'),
            },
      )
    } finally {
      setArchiving(false)
    }
  }

  return { archiveButton, archiving, archiveError, setArchived }
}

interface ArchiveDialogProps {
  buttonRef: Ref<HTMLButtonElement>
  title: string
  pending: boolean
  onConfirm: () => void
}

/** Archiving takes a lead out of the inbox, so it asks first. */
function ArchiveDialog({ buttonRef, title, pending, onConfirm }: ArchiveDialogProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <PendingButton
          ref={buttonRef}
          variant="outline"
          pending={pending}
          pendingLabel="Archiving the lead"
        >
          {!pending && <Archive aria-hidden="true" />}
          {pending ? 'Archiving' : 'Archive'}
        </PendingButton>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Archive this lead?</DialogTitle>
          <DialogDescription>
            {title} moves to Archived. You can restore it later with the same status.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Cancel</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button variant="destructive" onClick={onConfirm}>
              <Archive aria-hidden="true" />
              Archive lead
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** The first link the lead holds, one click away beside its name. */
function PrimaryLink({ lead, fields }: { lead: Lead; fields: readonly LeadField[] }): ReactNode {
  for (const field of fields) {
    const value = lead.values[field.key]
    if (field.type === 'url' && isHttpUrl(value)) {
      return (
        <Button asChild>
          <a href={value} target="_blank" rel="noopener noreferrer">
            <ExternalLink aria-hidden="true" />
            Open {field.label.toLowerCase()}{' '}
            <span className="sr-only">({linkHost(value)}, opens in a new tab)</span>
          </a>
        </Button>
      )
    }
  }
  return null
}
