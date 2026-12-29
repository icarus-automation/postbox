import { queryOptions, type QueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { readPost } from './post-document'
import type { EditorPost, PostPage, PostStatus, SavePostBody } from './posts'

const PAGE_SIZE = 20

export interface PostsFilter {
  page: number
  status?: PostStatus
  category?: string
  tag?: string
  search?: string
}

const LISTS_KEY = ['blog-posts', 'list']

export function postsPageQuery(filter: PostsFilter) {
  return queryOptions({
    queryKey: [...LISTS_KEY, filter],
    queryFn: ({ signal }) =>
      api<PostPage>('/blog/posts', { params: { ...filter, limit: PAGE_SIZE }, signal }),
  })
}

/** Drops the lists after a change. The editor shows none, and the next one to open reads again. */
export function forgetPostLists(queryClient: QueryClient): void {
  queryClient.removeQueries({ queryKey: LISTS_KEY })
}

/** Reads the list on screen again after a delete. The others read again when they open. */
export function refreshPostLists(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: LISTS_KEY })
}

export function postQuery(id: string) {
  return queryOptions({
    queryKey: ['blog-posts', 'detail', id],
    queryFn: async ({ signal }) => readPost(await api<EditorPost>(postPath(id), { signal })),
  })
}

function postPath(id: string): string {
  return `/blog/posts/${encodeURIComponent(id)}`
}

/** Saves a new draft. */
export async function createPost(body: SavePostBody): Promise<EditorPost> {
  return readPost(await api<EditorPost>('/blog/posts', { method: 'POST', body }))
}

export async function savePost(id: string, body: SavePostBody): Promise<EditorPost> {
  return readPost(await api<EditorPost>(postPath(id), { method: 'PUT', body }))
}

/** Puts the saved post on the site. Anything not saved yet stays behind. */
export async function publishPost(id: string): Promise<EditorPost> {
  return readPost(await api<EditorPost>(`${postPath(id)}/publish`, { method: 'POST', body: {} }))
}

export async function unpublishPost(id: string): Promise<EditorPost> {
  return readPost(await api<EditorPost>(`${postPath(id)}/unpublish`, { method: 'POST', body: {} }))
}

/** Deletes the post for good, and takes it off the site if it was there. */
export async function deletePost(id: string): Promise<void> {
  await api(postPath(id), { method: 'DELETE' })
}
