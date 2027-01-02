import { textParam } from '@/lib/search-params'

/** Where a testimonial or a collection entry stands. */
export type PublicationStatus = 'draft' | 'published' | 'archived'

export type PublicationMove = 'publish' | 'unpublish' | 'archive' | 'restore'

/** How a list is ordered: by time, or by the order someone dragged it into. */
export type ListOrder = 'newest' | 'manual'

export const LIST_ORDER_NAMES: Record<ListOrder, string> = {
  newest: 'Newest first',
  manual: 'Manual order',
}

/** What a manual list asks for, so it can be dragged as a whole. The API gives no more. */
export const MANUAL_LIST_LIMIT = 500
const PAGE_SIZE = 20

export function pageSize(order: ListOrder): number {
  return order === 'manual' ? MANUAL_LIST_LIMIT : PAGE_SIZE
}

/** The list's filters, as the URL holds them. */
export interface PublicationSearch {
  /** Left out, the list has drafts and published ones. The archive is a list of its own. */
  status?: PublicationStatus
  search?: string
  page?: number
}

const SEARCH_MAX_LENGTH = 200

/** Reads the filters from a query string. The API refuses anything this leaves out. */
export function validatePublicationSearch(search: Record<string, unknown>): PublicationSearch {
  const { status } = search
  const page = Number(search.page)

  return {
    status:
      status === 'draft' || status === 'published' || status === 'archived' ? status : undefined,
    search: textParam(search.search)?.trim().slice(0, SEARCH_MAX_LENGTH) || undefined,
    page: Number.isSafeInteger(page) && page > 1 ? page : undefined,
  }
}

/** What the dialog says about one that is saved already. */
export function statusNote(status: PublicationStatus): string {
  switch (status) {
    case 'draft':
      return 'This is a draft. Your website does not show it.'
    case 'published':
      return 'This is on your website. Changes show there once you save.'
    case 'archived':
      return 'This is archived. Restore it before you publish it again.'
  }
}
