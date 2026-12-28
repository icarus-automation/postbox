import { textParam } from '@/lib/search-params'
import type { LeadChannel } from './leads'

export type LeadView = 'all' | 'inbound' | 'prospects'

/** The view the inbox opens on, which is why the URL leaves it out. */
export const DEFAULT_VIEW: LeadView = 'inbound'

/** What the API filters on for each view. It counts an agent lead that is now inbound as `form`. */
export const VIEW_CHANNEL: Record<LeadView, LeadChannel | null> = {
  all: null,
  inbound: 'form',
  prospects: 'agent',
}

/** The list's filters, as the URL holds them. The lead page carries them along for "Back". */
export interface LeadsSearch {
  view?: Exclude<LeadView, 'inbound'>
  status?: string
  archived?: true
  page?: number
}

/** Reads the filters from a query string. Anything it does not know counts as not set. */
export function validateLeadsSearch(search: Record<string, unknown>): LeadsSearch {
  const view = search.view
  const archived = String(search.archived) === 'true'
  const page = Number(search.page)

  return {
    view: view === 'all' || view === 'prospects' ? view : undefined,
    // The archive holds leads at every status and shows no status filter. If one came along
    // in the URL, it would hide leads without saying so.
    status: archived ? undefined : textParam(search.status),
    archived: archived || undefined,
    page: Number.isSafeInteger(page) && page > 1 ? page : undefined,
  }
}
