import { z } from 'zod'
import { IMAGE_TYPES, type PostContent } from './posts'
import { toProseDoc } from './prose'

/*
 * Unsaved writing, kept in this browser in case the tab closes or crashes. Browsers may block
 * storage or run out of it. The post can still be saved then, so nothing here throws.
 */

export interface StoredDraft {
  /** When it was kept. */
  keptAt: string
  /** The `updatedAt` of the post it was written on. Empty for a new post. */
  baseUpdatedAt: string
  content: PostContent
}

const term = z.object({ id: z.string(), name: z.string(), slug: z.string() })

const image = z.object({
  id: z.string(),
  url: z.string(),
  alt: z.string(),
  contentType: z.enum(IMAGE_TYPES),
  altDraft: z.string().optional(),
})
const slot = z.object({ media: image.nullable() })

const prose = { doc: z.unknown().transform(toProseDoc), html: z.string() }

const block = z.discriminatedUnion('kind', [
  z.object({ id: z.string(), kind: z.literal('rich_text'), ...prose }),
  z.object({
    id: z.string(),
    kind: z.literal('heading'),
    level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    text: z.string(),
    anchor: z.string().optional(),
  }),
  z.object({ id: z.string(), kind: z.literal('image'), image: slot }),
  z.object({
    id: z.string(),
    kind: z.literal('media_text'),
    side: z.enum(['image_left', 'image_right']),
    image: slot,
    heading: z.string().nullable(),
    ...prose,
  }),
  z.object({ id: z.string(), kind: z.literal('divider') }),
])

const storedDraft: z.ZodType<StoredDraft> = z.object({
  keptAt: z.string(),
  baseUpdatedAt: z.string(),
  content: z.object({
    title: z.string(),
    slug: z.string(),
    hasCustomSlug: z.boolean(),
    excerpt: z.string(),
    metaTitle: z.string(),
    metaDescription: z.string(),
    ogImage: image.nullable(),
    coverImage: image.nullable(),
    category: term.nullable(),
    tags: z.array(term),
    blocks: z.array(block),
  }),
})

/** Drafts are per person and workspace, so nobody is offered someone else's on a shared computer. */
export function draftKey(workspaceId: string, userId: string, postId: string): string {
  return `postbox:post-draft:${workspaceId}:${userId}:${postId}`
}

/** The kept draft, or null when there is none that still makes sense. */
export function readDraft(key: string): StoredDraft | null {
  try {
    return storedDraft.safeParse(JSON.parse(localStorage.getItem(key) ?? 'null')).data ?? null
  } catch {
    return null
  }
}

export function keepDraft(key: string, draft: StoredDraft): void {
  try {
    localStorage.setItem(key, JSON.stringify(draft))
  } catch {
    // See above.
  }
}

export function dropDraft(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    // See above.
  }
}
