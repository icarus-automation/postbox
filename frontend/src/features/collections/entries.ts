import { queryOptions, type QueryClient } from '@tanstack/react-query'
import type { MediaRef } from '@/features/blog/posts'
import { titleField, type FieldValue } from '@/features/fields/fields'
import {
  pageSize,
  type ListOrder,
  type PublicationMove,
  type PublicationStatus,
} from '@/features/publishing/publication'
import { api } from '@/lib/api'
import { refreshCollections, type CollectionField } from './collections'

/** What an entry holds for one field. An image comes whole, so a form can show it. */
export type EntryValue = FieldValue | MediaRef

/** Keyed by field key, with null where a field is empty. */
export type EntryValues = Record<string, EntryValue>

export interface Entry {
  id: string
  status: PublicationStatus
  publishedAt: string | null
  updatedAt: string
  values: EntryValues
}

export interface EntryPage {
  data: Entry[]
  meta: { total: number; page: number; limit: number; lastPage: number }
}

/** What lists and dialogs call an entry. */
export function entryTitle(entry: Entry, fields: readonly CollectionField[]): string {
  const field = titleField(fields)
  const value = field && entry.values[field.key]
  return typeof value === 'string' ? value : 'Untitled entry'
}

export interface EntriesFilter {
  /** Decides how many a page holds. */
  order: ListOrder
  page: number
  status?: PublicationStatus
  search?: string
}

export function entriesPageQuery(collectionId: string, { order, ...filter }: EntriesFilter) {
  const params = { ...filter, limit: pageSize(order) }
  return queryOptions({
    queryKey: ['collection-entries', collectionId, params],
    queryFn: ({ signal }) => api<EntryPage>(entriesPath(collectionId), { params, signal }),
  })
}

/** Reads the entries on screen again after a change, and how many the collection has. */
export async function refreshEntries(
  queryClient: QueryClient,
  collectionId: string,
): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['collection-entries', collectionId] }),
    refreshCollections(queryClient),
  ])
}

/** The values to save, with an image as its id. Left out, a value or the state stays. */
export interface EntryBody {
  values: Record<string, FieldValue>
  isPublished?: boolean
}

function entriesPath(collectionId: string): string {
  return `/collections/${encodeURIComponent(collectionId)}/entries`
}

function entryPath(collectionId: string, id: string): string {
  return `${entriesPath(collectionId)}/${encodeURIComponent(id)}`
}

export async function createEntry(collectionId: string, body: EntryBody): Promise<void> {
  await api(entriesPath(collectionId), { method: 'POST', body })
}

export async function saveEntry(
  collectionId: string,
  id: string,
  body: EntryBody,
): Promise<void> {
  await api(entryPath(collectionId, id), { method: 'PATCH', body })
}

/** Moves it to another state. Restoring makes it a draft, even if it was published before. */
export async function moveEntry(
  collectionId: string,
  id: string,
  move: PublicationMove,
): Promise<void> {
  await api(`${entryPath(collectionId, id)}/${move}`, { method: 'POST', body: {} })
}

/** Deletes it for good, and takes it off the site if it was there. */
export async function deleteEntry(collectionId: string, id: string): Promise<void> {
  await api(entryPath(collectionId, id), { method: 'DELETE' })
}

/** Puts these in the order given. Any that are left out keep their places. */
export async function reorderEntries(collectionId: string, ids: string[]): Promise<void> {
  await api(`${entriesPath(collectionId)}/order`, { method: 'PUT', body: { ids } })
}
