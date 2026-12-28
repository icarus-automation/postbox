import { useQuery } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { Search } from 'lucide-react'
import { useState, type SyntheticEvent } from 'react'
import { FilterLink, FilterTabs } from '@/components/filter-link'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { termsQuery, type TermKind } from '@/features/blog-terms/blog-terms'
import type { PostStatus } from './posts'
import type { BlogSearch } from './posts-search'

const STATUSES: { status: PostStatus | undefined; label: string }[] = [
  { status: undefined, label: 'All posts' },
  { status: 'draft', label: 'Drafts' },
  { status: 'published', label: 'Published' },
]

/** Drafts, published posts, or both. Switching keeps the other filters and starts at page 1. */
export function StatusTabs({ search }: { search: BlogSearch }) {
  return (
    <FilterTabs label="Filter posts by status">
      {STATUSES.map(({ status, label }) => (
        <FilterLink
          key={label}
          to="/blog"
          search={{ ...search, status, page: undefined }}
          shape="tab"
          active={status === search.status}
        >
          {label}
        </FilterLink>
      ))}
    </FilterTabs>
  )
}

/** Finds posts by title once someone presses Enter. */
export function TitleSearch({ search }: { search: BlogSearch }) {
  const navigate = useNavigate()
  const applied = search.search ?? ''
  const [text, setText] = useState(applied)
  const [lastApplied, setLastApplied] = useState(applied)

  // Going back, or clearing the filters, changes the search from outside of this box.
  if (applied !== lastApplied) {
    setLastApplied(applied)
    setText(applied)
  }

  function apply(event: SyntheticEvent) {
    event.preventDefault()
    void navigate({
      to: '/blog',
      search: { ...search, search: text.trim() || undefined, page: undefined },
    })
  }

  return (
    <form role="search" className="relative w-full sm:w-auto sm:min-w-40 sm:flex-1 lg:w-56 lg:flex-none" onSubmit={apply}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        aria-label="Search post titles"
        placeholder="Search titles"
        enterKeyHint="search"
        maxLength={200}
        className="ps-8"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
    </form>
  )
}

/** Stands for "no filter". Radix takes no empty value, and no slug has a star in it. */
const ANY = '*'

/** Narrows the list to one category or tag. */
export function TermFilter({ kind, search }: { kind: TermKind; search: BlogSearch }) {
  const navigate = useNavigate()
  const terms = useQuery(termsQuery(kind)).data ?? []
  const slug = search[kind]
  const all = kind === 'category' ? 'All categories' : 'All tags'

  function filter(value: string) {
    void navigate({
      to: '/blog',
      search: { ...search, [kind]: value === ANY ? undefined : value, page: undefined },
    })
  }

  return (
    <Select value={slug ?? ANY} onValueChange={filter}>
      <SelectTrigger
        aria-label={kind === 'category' ? 'Category' : 'Tag'}
        className="min-w-0 flex-1 lg:w-44 lg:flex-none"
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper">
        <SelectItem value={ANY}>{all}</SelectItem>
        {/* A slug nobody has, such as one from an old link, reads as itself. */}
        {slug && !terms.some((term) => term.slug === slug) && (
          <SelectItem value={slug}>{slug}</SelectItem>
        )}
        {terms.map((term) => (
          <SelectItem key={term.id} value={term.slug}>
            {term.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
