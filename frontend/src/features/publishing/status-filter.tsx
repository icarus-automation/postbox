import { FilterLink, FilterTabs } from '@/components/filter-link'
import { Separator } from '@/components/ui/separator'
import type { PublicationStatus } from './publication'

const STATUSES: { status: PublicationStatus | undefined; label: string }[] = [
  { status: undefined, label: 'All' },
  { status: 'published', label: 'Published' },
  { status: 'draft', label: 'Drafts' },
]

interface StatusFilterProps {
  /** What the list holds, such as "testimonials". */
  plural: string
  active: PublicationStatus | undefined
}

/** Which ones to list. Switching keeps the search and starts at page 1. */
export function StatusFilter({ plural, active }: StatusFilterProps) {
  const only = (status: PublicationStatus | undefined) => (current: { search?: string }) => ({
    search: current.search,
    status,
    page: undefined,
  })

  return (
    <div className="flex flex-wrap items-center gap-2">
      <FilterTabs label={`Filter ${plural} by status`}>
        {STATUSES.map(({ status, label }) => (
          <FilterLink
            key={label}
            to="."
            search={only(status)}
            shape="tab"
            active={status === active}
          >
            {label}
          </FilterLink>
        ))}
      </FilterTabs>
      {/* "All" leaves the archive out, so a rule keeps it apart. */}
      <Separator orientation="vertical" className="mx-1 h-4 self-center! max-sm:hidden" />
      <FilterLink to="." search={only('archived')} shape="pill" active={active === 'archived'}>
        Archived
      </FilterLink>
    </div>
  )
}
