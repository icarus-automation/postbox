import { FilterLink, FilterTabs } from '@/components/filter-link'
import { Separator } from '@/components/ui/separator'
import { statusLabel } from './leads'
import { DEFAULT_VIEW, type LeadsSearch, type LeadView } from './leads-search'

const VIEWS: { view: LeadView; label: string }[] = [
  { view: 'all', label: 'All' },
  { view: 'inbound', label: 'Inbound' },
  { view: 'prospects', label: 'Prospects' },
]

/** Where leads came from. Switching keeps the status or the archive, and starts at page 1. */
export function ViewFilter({ search }: { search: LeadsSearch }) {
  const current = search.view ?? DEFAULT_VIEW

  return (
    <FilterTabs label="Filter leads by channel">
      {VIEWS.map(({ view, label }) => (
        <FilterLink
          key={view}
          to="/leads"
          search={{ ...search, view: view === 'inbound' ? undefined : view, page: undefined }}
          shape="tab"
          active={view === current}
        >
          {label}
        </FilterLink>
      ))}
    </FilterTabs>
  )
}

interface StatusFilterProps {
  search: LeadsSearch
  /** The status in use, or null for all of them. */
  status: string | null
  options: readonly string[]
  /** What the organization calls the status field. */
  label: string
}

/** How far along leads are. Picking a status leaves the archive, which has no statuses. */
export function StatusFilter({ search, status, options, label }: StatusFilterProps) {
  const archived = search.archived === true

  return (
    <nav
      aria-label={`Filter leads by ${label.toLowerCase()}`}
      className="flex min-w-0 flex-1 flex-wrap items-center gap-2"
    >
      {[null, ...options].map((option) => (
        <FilterLink
          key={option}
          to="/leads"
          search={{ view: search.view, status: option ?? undefined }}
          shape="pill"
          active={!archived && option === status}
        >
          {option === null ? 'All' : statusLabel(option)}
        </FilterLink>
      ))}
      {/* The archive is another list and not a status, so a rule keeps it apart. */}
      <Separator orientation="vertical" className="mx-1 h-4 self-center! max-sm:hidden" />
      <FilterLink
        to="/leads"
        search={{ view: search.view, archived: true }}
        shape="pill"
        active={archived}
      >
        Archived
      </FilterLink>
    </nav>
  )
}
