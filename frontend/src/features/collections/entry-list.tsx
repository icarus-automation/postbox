import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getRouteApi, Link, Navigate, useNavigate } from '@tanstack/react-router'
import { Archive, Layers, Plus, SearchX, TableProperties } from 'lucide-react'
import { useCallback, useRef, useState, type ComponentProps } from 'react'
import { EmptyState } from '@/components/empty-state'
import { ErrorAlert } from '@/components/error-alert'
import { Page, PageHeader } from '@/components/page'
import { Pagination } from '@/components/pagination'
import { SearchForm } from '@/components/search-form'
import { TableCard, TableSkeleton } from '@/components/table-card'
import { Button } from '@/components/ui/button'
import { useIsEditor } from '@/features/auth/admission'
import { titleField } from '@/features/fields/fields'
import { StatusFilter } from '@/features/publishing/status-filter'
import { errorMessage } from '@/lib/api'
import { pageParam } from '@/lib/search-params'
import type { Collection } from './collections'
import { entriesPageQuery } from './entries'
import { EntryFormDialog } from './entry-form-dialog'
import { EntryTable } from './entry-table'

const route = getRouteApi('/_app/collections/$key')

/** A collection's entries. Key it by collection, so one never shows under another's name. */
export function EntryList({ collection }: { collection: Collection }) {
  const search = route.useSearch()
  const navigate = useNavigate()
  const page = search.page ?? 1
  const { name, order, fields } = collection
  const link = { to: '/collections/$key', params: { key: collection.key } } as const
  const [adding, setAdding] = useState(false)
  const newButton = useRef<HTMLButtonElement>(null)
  const focusNewButton = useCallback(() => newButton.current?.focus(), [])

  const listQuery = entriesPageQuery(collection.id, { ...search, order, page })
  const read = useQuery({
    ...listQuery,
    // The last list stays up while the next one loads, so the filters do not jump.
    placeholderData: keepPreviousData,
  })
  const entries = read.data
  const title = titleField(fields)
  // An entry needs something to hold. Ones from before its fields were deleted still show.
  const unfinished = fields.length === 0

  function content() {
    if (unfinished && collection.entryCount === 0) return <NoFields collection={collection} />
    // A failed refresh keeps the list. A filter that failed has none of its own to keep.
    if (read.isError && !entries) {
      return (
        <ErrorAlert
          title="Could not load entries"
          message={errorMessage(read.error, 'Could not load entries.')}
          onRetry={() => void read.refetch()}
        />
      )
    }
    if (!entries) return <TableSkeleton label={name} rows={6} />

    const { data, meta } = entries
    if (!read.isPlaceholderData && page > meta.lastPage) {
      // The list got shorter, or the link is old. An empty page would say there are none.
      return <Navigate {...link} search={{ ...search, page: pageParam(meta.lastPage) }} replace />
    }
    if (data.length === 0 && meta.total > 0) {
      // The last one on the last page is gone. The page before it is on its way.
      return <TableSkeleton label={name} rows={6} />
    }
    if (data.length === 0) {
      if (search.status === 'archived' && !search.search) {
        return (
          <EmptyState icon={Archive} title="No archived entries">
            Entries you archive appear here.
          </EmptyState>
        )
      }
      return search.status || search.search ? (
        <EmptyState icon={SearchX} title="No entries match">
          Try another filter, or{' '}
          <Link {...link} search={{}}>
            see every entry
          </Link>
          .
        </EmptyState>
      ) : (
        <EmptyState
          icon={Layers}
          title="No entries yet"
          action={!unfinished && <NewButton onClick={() => setAdding(true)} />}
        >
          Add your first entry. It stays a draft until you publish it.
        </EmptyState>
      )
    }
    return (
      <div aria-busy={read.isPlaceholderData} className="transition-opacity aria-busy:opacity-60">
        <TableCard>
          <EntryTable
            collection={collection}
            entries={data}
            queryKey={listQuery.queryKey}
            // The archive is not on the website, so its order does not matter.
            sortable={order === 'manual' && search.status !== 'archived'}
            onRowGone={focusNewButton}
          />
          <Pagination meta={meta} />
        </TableCard>
      </div>
    )
  }

  return (
    <Page>
      <PageHeader
        title={
          <>
            {name}{' '}
            {entries && (
              <span className="font-normal text-muted-foreground tabular-nums">
                ({entries.meta.total})
              </span>
            )}
          </>
        }
        description={
          order === 'manual'
            ? 'Drag entries into the order your website shows them in.'
            : 'Your website shows the entry you published last first.'
        }
        action={!unfinished && <NewButton ref={newButton} onClick={() => setAdding(true)} />}
      />

      <div className="grid grid-cols-1 gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <StatusFilter plural="entries" active={search.status} />
          {title && (
            <SearchForm
              label={`Search by ${title.label}`}
              placeholder={`Search by ${title.label}`}
              applied={search.search}
              onSearch={(text) =>
                void navigate({ ...link, search: { ...search, search: text, page: undefined } })
              }
            />
          )}
        </div>

        {content()}
      </div>

      <EntryFormDialog
        collection={collection}
        open={adding}
        onOpenChange={setAdding}
        onFocusReturn={focusNewButton}
      />
    </Page>
  )
}

function NewButton(props: Pick<ComponentProps<typeof Button>, 'ref' | 'onClick'>) {
  return (
    <Button {...props}>
      <Plus aria-hidden="true" />
      New entry
    </Button>
  )
}

function NoFields({ collection }: { collection: Collection }) {
  const editor = useIsEditor()

  return (
    <EmptyState
      icon={TableProperties}
      title="No fields yet"
      action={
        editor && (
          <Button asChild>
            <Link to="/settings/collections/$key" params={{ key: collection.key }}>
              Add fields
            </Link>
          </Button>
        )
      }
    >
      {editor
        ? 'Fields are what an entry holds, such as a name or a photo. Add them before the first entry.'
        : 'An owner or admin has to add fields before anyone can add entries.'}
    </EmptyState>
  )
}
