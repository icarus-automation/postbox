import { Link } from '@tanstack/react-router'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { pageParam } from '@/lib/search-params'

interface PaginationProps {
  meta: { total: number; page: number; limit: number; lastPage: number }
}

/**
 * The foot of a table, once the list runs past one page. The heading has the total. Its links
 * change the page in the URL and keep the filters.
 */
export function Pagination({ meta }: PaginationProps) {
  if (meta.lastPage <= 1) return null

  const first = (meta.page - 1) * meta.limit + 1
  const last = Math.min(first + meta.limit - 1, meta.total)

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 border-t px-4 py-3 text-muted-foreground tabular-nums">
      <p>
        Showing {first} to {last} of {meta.total}.
      </p>
      <nav aria-label="Pagination" className="flex items-center gap-2">
        <p className="me-2">
          Page {meta.page} of {meta.lastPage}
        </p>
        {meta.page > 1 && (
          <Button asChild variant="outline" size="sm" className="text-foreground">
            <Link to="." search={(search) => ({ ...search, page: pageParam(meta.page - 1) })}>
              <ChevronLeft aria-hidden="true" />
              Previous
            </Link>
          </Button>
        )}
        {meta.page < meta.lastPage && (
          <Button asChild variant="outline" size="sm" className="text-foreground">
            <Link to="." search={(search) => ({ ...search, page: meta.page + 1 })}>
              Next
              <ChevronRight aria-hidden="true" />
            </Link>
          </Button>
        )}
      </nav>
    </div>
  )
}
