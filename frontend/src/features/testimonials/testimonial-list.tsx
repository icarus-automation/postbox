import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { getRouteApi, Link, Navigate, useNavigate } from '@tanstack/react-router'
import { Archive, Plus, Quote, SearchX } from 'lucide-react'
import { useCallback, useRef, useState, type ComponentProps } from 'react'
import { EmptyState } from '@/components/empty-state'
import { ErrorAlert } from '@/components/error-alert'
import { Page, PageHeader } from '@/components/page'
import { Pagination } from '@/components/pagination'
import { SearchForm } from '@/components/search-form'
import { TableCard, TableSkeleton } from '@/components/table-card'
import { Button } from '@/components/ui/button'
import { StatusFilter } from '@/features/publishing/status-filter'
import { errorMessage } from '@/lib/api'
import { pageParam } from '@/lib/search-params'
import { TestimonialFormDialog } from './testimonial-form-dialog'
import { TestimonialOrderSelect } from './testimonial-order-select'
import { TestimonialTable } from './testimonial-table'
import { testimonialSettingsQuery, testimonialsPageQuery } from './testimonials-api'

const route = getRouteApi('/_app/testimonials')

export function TestimonialList() {
  const search = route.useSearch()
  const navigate = useNavigate()
  const page = search.page ?? 1
  const [adding, setAdding] = useState(false)
  const newButton = useRef<HTMLButtonElement>(null)
  const focusNewButton = useCallback(() => newButton.current?.focus(), [])

  const settings = useQuery(testimonialSettingsQuery)
  const order = settings.data?.order
  const listQuery = testimonialsPageQuery({ ...search, order: order ?? 'newest', page })
  const read = useQuery({
    ...listQuery,
    // The order decides how many to ask for.
    enabled: order !== undefined,
    // The last list stays up while the next one loads, so the filters do not jump.
    placeholderData: keepPreviousData,
  })
  const testimonials = read.data
  const failed = settings.isError && !settings.data ? settings : read

  function content() {
    // A failed refresh keeps the list. A filter that failed has none of its own to keep.
    if (failed.isError && !testimonials) {
      return (
        <ErrorAlert
          title="Could not load testimonials"
          message={errorMessage(failed.error, 'Could not load testimonials.')}
          onRetry={() => void failed.refetch()}
        />
      )
    }
    if (!testimonials) return <TableSkeleton label="Testimonials" rows={6} />

    const { data, meta } = testimonials
    if (!read.isPlaceholderData && page > meta.lastPage) {
      // The list got shorter, or the link is old. An empty page would say there are none.
      return (
        <Navigate
          to="/testimonials"
          search={{ ...search, page: pageParam(meta.lastPage) }}
          replace
        />
      )
    }
    if (data.length === 0 && meta.total > 0) {
      // The last one on the last page is gone. The page before it is on its way.
      return <TableSkeleton label="Testimonials" rows={6} />
    }
    if (data.length === 0) {
      if (search.status === 'archived' && !search.search) {
        return (
          <EmptyState icon={Archive} title="No archived testimonials">
            Testimonials you archive appear here.
          </EmptyState>
        )
      }
      return search.status || search.search ? (
        <EmptyState icon={SearchX} title="No testimonials match">
          Try another filter, or{' '}
          <Link to="/testimonials" search={{}}>
            see every testimonial
          </Link>
          .
        </EmptyState>
      ) : (
        <EmptyState
          icon={Quote}
          title="No testimonials yet"
          action={<NewButton onClick={() => setAdding(true)} />}
        >
          Add your first testimonial. It stays a draft until you publish it.
        </EmptyState>
      )
    }
    return (
      <div aria-busy={read.isPlaceholderData} className="transition-opacity aria-busy:opacity-60">
        <TableCard>
          <TestimonialTable
            testimonials={data}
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
            Testimonials{' '}
            {testimonials && (
              <span className="font-normal text-muted-foreground tabular-nums">
                ({testimonials.meta.total})
              </span>
            )}
          </>
        }
        description={
          order === 'manual'
            ? 'What customers and the press say about you, in the order your website shows it.'
            : 'What customers and the press say about you, newest change first.'
        }
        action={<NewButton ref={newButton} onClick={() => setAdding(true)} />}
      />

      <div className="grid grid-cols-1 gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <StatusFilter plural="testimonials" active={search.status} />
          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto sm:flex-1 sm:justify-end lg:flex-none">
            <SearchForm
              label="Search quotes and names"
              placeholder="Search quotes and names"
              applied={search.search}
              onSearch={(text) =>
                void navigate({
                  to: '/testimonials',
                  search: { ...search, search: text, page: undefined },
                })
              }
            />
            {order && <TestimonialOrderSelect order={order} />}
          </div>
        </div>

        {content()}
      </div>

      <TestimonialFormDialog open={adding} onOpenChange={setAdding} onFocusReturn={focusNewButton} />
    </Page>
  )
}

function NewButton(props: Pick<ComponentProps<typeof Button>, 'ref' | 'onClick'>) {
  return (
    <Button {...props}>
      <Plus aria-hidden="true" />
      New testimonial
    </Button>
  )
}
