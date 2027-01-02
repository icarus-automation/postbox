import { queryOptions, type QueryClient } from '@tanstack/react-query'
import type { FieldInput } from '@/features/fields/field-form'
import type { Field, FieldType } from '@/features/fields/fields'
import type { ListOrder } from '@/features/publishing/publication'
import { api } from '@/lib/api'

export interface CollectionField extends Field {
  /** No two entries share its value, archived ones included. */
  isUnique: boolean
}

/** A content type the organization defined for itself, such as team members. */
export interface Collection {
  id: string
  /** In the address the website reads it from. It never changes, and neither does the order. */
  key: string
  name: string
  order: ListOrder
  /** In the order forms show them. */
  fields: CollectionField[]
  /** Archived ones included. */
  entryCount: number
}

export const COLLECTION_FIELD_TYPES: readonly FieldType[] = [
  'text',
  'long_text',
  'number',
  'select',
  'url',
  'email',
  'boolean',
  'date',
  'image',
]

/** Every collection with its fields. The sidebar, the entry lists and Settings all read it. */
export const collectionsQuery = queryOptions({
  queryKey: ['collections'],
  queryFn: ({ signal }) => api<Collection[]>('/collections', { signal }),
})

export function refreshCollections(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: collectionsQuery.queryKey })
}

export function countEntries(count: number): string {
  return `${count} ${count === 1 ? 'entry' : 'entries'}`
}

export interface NewCollection {
  name: string
  key: string
  order: ListOrder
}

export function createCollection(body: NewCollection): Promise<Collection> {
  return api<Collection>('/collections', { method: 'POST', body })
}

function collectionPath(id: string): string {
  return `/collections/${encodeURIComponent(id)}`
}

export async function renameCollection(id: string, name: string): Promise<void> {
  await api(collectionPath(id), { method: 'PATCH', body: { name } })
}

/** The API refuses while the collection has entries. */
export async function deleteCollection(id: string): Promise<void> {
  await api(collectionPath(id), { method: 'DELETE' })
}

export async function createField(collectionId: string, field: FieldInput): Promise<void> {
  await api(`${collectionPath(collectionId)}/fields`, { method: 'POST', body: field })
}

function fieldPath(collectionId: string, fieldId: string): string {
  return `${collectionPath(collectionId)}/fields/${encodeURIComponent(fieldId)}`
}

/** Saves all but the key and the type, which a field keeps for good. */
export async function updateField(
  collectionId: string,
  fieldId: string,
  { label, isRequired, isUnique, options }: FieldInput,
): Promise<void> {
  await api(fieldPath(collectionId, fieldId), {
    method: 'PATCH',
    body: { label, isRequired, isUnique, options },
  })
}

/** Deletes the field, and its value from every entry. */
export async function deleteField(collectionId: string, fieldId: string): Promise<void> {
  await api(fieldPath(collectionId, fieldId), { method: 'DELETE' })
}

export async function reorderFields(collectionId: string, ids: string[]): Promise<void> {
  await api(`${collectionPath(collectionId)}/fields/order`, { method: 'PUT', body: { ids } })
}
