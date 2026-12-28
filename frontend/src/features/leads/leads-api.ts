import { queryOptions, type QueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { STATUS_KEY, type Lead, type LeadChannel, type LeadPage, type LeadValues } from './leads'

const PAGE_SIZE = 20

export interface LeadsFilter {
  page: number
  archived: boolean
  status: string | null
  channel: LeadChannel | null
}

const LISTS_KEY = ['leads', 'list']

export function leadsPageQuery(filter: LeadsFilter) {
  return queryOptions({
    queryKey: [...LISTS_KEY, filter],
    queryFn: ({ signal }) =>
      api<LeadPage>('/leads', { params: { ...filter, limit: PAGE_SIZE }, signal }),
  })
}

export function leadQuery(id: string) {
  return queryOptions({
    queryKey: ['leads', 'detail', id],
    queryFn: ({ signal }) => api<Lead>(leadPath(id), { signal }),
  })
}

function leadPath(id: string): string {
  return `/leads/${encodeURIComponent(id)}`
}

/*
 * Status, archive and values are saved by separate requests that can overlap. Each answer is
 * the whole lead as it was at that moment, so each save keeps only the part it changed.
 * Otherwise a slow answer would undo what a faster one saved.
 */

export async function saveLeadStatus(
  queryClient: QueryClient,
  id: string,
  status: string,
): Promise<Lead> {
  const saved = await api<Lead>(`${leadPath(id)}/status`, { method: 'PATCH', body: { status } })
  updateLead(queryClient, saved, (current) => ({
    ...current,
    values: { ...current.values, [STATUS_KEY]: saved.values[STATUS_KEY] ?? null },
  }))
  return saved
}

export async function saveLeadArchived(
  queryClient: QueryClient,
  id: string,
  isArchived: boolean,
): Promise<Lead> {
  const saved = await api<Lead>(`${leadPath(id)}/archive`, {
    method: 'PATCH',
    body: { isArchived },
  })
  updateLead(queryClient, saved, (current) => ({ ...current, isArchived: saved.isArchived }))
  return saved
}

/** `values` holds only what changed. A null clears the value. */
export async function saveLeadValues(
  queryClient: QueryClient,
  id: string,
  values: LeadValues,
): Promise<Lead> {
  const saved = await api<Lead>(leadPath(id), { method: 'PATCH', body: { values } })
  updateLead(queryClient, saved, (current) => ({
    ...saved,
    values: { ...saved.values, [STATUS_KEY]: current.values[STATUS_KEY] ?? null },
    isArchived: current.isArchived,
  }))
  return saved
}

function updateLead(queryClient: QueryClient, saved: Lead, merge: (current: Lead) => Lead): void {
  const { queryKey } = leadQuery(saved.id)
  // A read that started before this save would bring back the old lead.
  void queryClient.cancelQueries({ queryKey })
  queryClient.setQueryData(queryKey, (current) => {
    if (!current) return current
    const later = Date.parse(saved.updatedAt) > Date.parse(current.updatedAt) ? saved : current
    return { ...merge(current), updatedAt: later.updatedAt }
  })

  // The lead may have left a list or joined another. A cached list would show it in the old
  // place for a moment, so it goes, and a list on screen is read again.
  queryClient.removeQueries({ queryKey: LISTS_KEY, type: 'inactive' })
  void queryClient.invalidateQueries({ queryKey: LISTS_KEY })
}
