import { slugProblem } from '@/features/blog-terms/blog-terms'
import { textParam } from '@/lib/search-params'
import type { PostStatus } from './posts'

/** The list's filters, as the URL holds them. The editor carries them along for "Back". */
export interface BlogSearch {
  status?: PostStatus
  /** A category's slug. */
  category?: string
  /** A tag's slug. */
  tag?: string
  /** Part of a title. */
  search?: string
  page?: number
}

const SEARCH_MAX_LENGTH = 200

/** Reads the filters from a query string. The API refuses anything this leaves out. */
export function validateBlogSearch(search: Record<string, unknown>): BlogSearch {
  const page = Number(search.page)

  return {
    status: search.status === 'draft' || search.status === 'published' ? search.status : undefined,
    category: slugParam(search.category),
    tag: slugParam(search.tag),
    search: textParam(search.search)?.trim().slice(0, SEARCH_MAX_LENGTH) || undefined,
    page: Number.isSafeInteger(page) && page > 1 ? page : undefined,
  }
}

function slugParam(value: unknown): string | undefined {
  const slug = textParam(value)
  return slug !== undefined && slugProblem(slug) === null ? slug : undefined
}
