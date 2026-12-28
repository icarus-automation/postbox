import { slugify } from '@/features/blog-terms/blog-terms'
import { withStoredImages, type StoredImages } from './media'
import { contentKey, followingSlug, imagesOf, savedAnchor, unsavedAlt } from './post-document'
import {
  MAX_BLOCKS,
  type Block,
  type EditorPost,
  type PostContent,
  type PostImage,
} from './posts'

/** Edits to one field with shorter pauses than this undo in one step. */
const EDIT_PAUSE_MS = 600
const HISTORY_LIMIT = 200

/**
 * The post being written, with its undo history. Text and blocks share one history, so undo
 * always takes back the last thing that happened, wherever it was.
 */
export interface PostDraft {
  content: PostContent
  /** The post as the API last sent it. Its status and dates are the ones on screen. */
  saved: EditorPost
  /** Oldest first. */
  past: PostContent[]
  /** Next to redo first. */
  future: PostContent[]
  /** What the last edit was to, and when, until something ends its undo step. */
  lastEdit: { key: string; at: number } | null
  /** Heading anchors the API refused, by block id. */
  refusedAnchors: Record<string, { anchor: string; message: string }>
}

/** One change to a post. It returns the same object when there is nothing to change. */
export type Change = (content: PostContent, saved: EditorPost) => PostContent

export type DraftAction =
  | {
      type: 'edit'
      change: Change
      at: number
      /** Names the field, so quick edits to it join into one undo step. */
      key?: string
    }
  /** Rewrites what is on screen without an undo step, such as tidying a slug on blur. */
  | { type: 'tidy'; change: Change }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'images-stored'; stored: StoredImages }
  | { type: 'saved'; sent: PostContent; post: EditorPost }
  | { type: 'status-changed'; post: EditorPost }
  | { type: 'anchors-refused'; refusals: Record<string, string>; sent: PostContent }

export function openDraft(post: EditorPost): PostDraft {
  return {
    content: contentOf(post),
    saved: post,
    past: [],
    future: [],
    lastEdit: null,
    refusedAnchors: {},
  }
}

export function contentOf(post: EditorPost): PostContent {
  return {
    title: post.title,
    slug: post.slug,
    hasCustomSlug: post.hasCustomSlug,
    excerpt: post.excerpt,
    metaTitle: post.metaTitle,
    metaDescription: post.metaDescription,
    ogImage: post.ogImage,
    coverImage: post.coverImage,
    category: post.category,
    tags: post.tags,
    blocks: post.blocks,
  }
}

export function draftReducer(draft: PostDraft, action: DraftAction): PostDraft {
  switch (action.type) {
    case 'edit': {
      const content = action.change(draft.content, draft.saved)
      if (content === draft.content) return draft

      const { key, at } = action
      const joins =
        key !== undefined &&
        draft.lastEdit?.key === key &&
        at - draft.lastEdit.at < EDIT_PAUSE_MS
      return {
        ...draft,
        content,
        past: joins ? draft.past : [...draft.past, draft.content].slice(-HISTORY_LIMIT),
        future: [],
        lastEdit: key === undefined ? null : { key, at },
      }
    }

    case 'tidy':
      return { ...draft, content: action.change(draft.content, draft.saved) }

    case 'undo': {
      const previous = draft.past.at(-1)
      if (!previous) return draft
      return {
        ...draft,
        content: withSlug(previous, draft.saved),
        past: draft.past.slice(0, -1),
        future: [draft.content, ...draft.future],
        lastEdit: null,
      }
    }

    case 'redo': {
      const [next, ...future] = draft.future
      if (!next) return draft
      return {
        ...draft,
        content: withSlug(next, draft.saved),
        past: [...draft.past, draft.content],
        future,
        lastEdit: null,
      }
    }

    case 'images-stored':
      return everywhere(draft, (content) => withStoredImages(content, action.stored))

    case 'saved': {
      const { sent, post } = action
      const next = everywhere({ ...draft, saved: post }, (content) => withAnchors(content, post))
      // Anything typed while the request was out stays, and so does alt text that was not stored.
      const settled =
        contentKey(draft.content) === contentKey(sent) &&
        imagesOf(sent).every((image) => unsavedAlt(image) === null)
      return {
        ...next,
        content: settled ? contentOf(post) : withSlug(next.content, post),
        lastEdit: null,
        refusedAnchors: {},
      }
    }

    case 'status-changed':
      return { ...draft, saved: action.post }

    case 'anchors-refused': {
      const refused = Object.entries(action.refusals).map(([id, message]) => {
        const block = action.sent.blocks.find((other) => other.id === id)
        return [id, { anchor: anchorOf(block), message }] as const
      })
      return { ...draft, refusedAnchors: Object.fromEntries(refused) }
    }
  }
}

/** Applies something the API settled to what is on screen and to every step of the history. */
function everywhere(draft: PostDraft, change: (content: PostContent) => PostContent): PostDraft {
  return {
    ...draft,
    content: change(draft.content),
    past: draft.past.map(change),
    future: draft.future.map(change),
  }
}

/** The slug that shows while nobody has typed one. */
function titleSlug(title: string, saved: EditorPost): string {
  // A published post keeps its address when its title changes.
  if (saved.status === 'published') return saved.slug
  return title.trim() ? followingSlug(title, saved.slug) : ''
}

function withSlug(content: PostContent, saved: EditorPost): PostContent {
  return content.hasCustomSlug ? content : { ...content, slug: titleSlug(content.title, saved) }
}

/** Gives headings the anchors the API made for them. A blank one means "keep it" to the API. */
function withAnchors(content: PostContent, saved: EditorPost): PostContent {
  return {
    ...content,
    blocks: content.blocks.map((block) => {
      if (block.kind !== 'heading' || anchorOf(block) !== '') return block
      const anchor = savedAnchor(saved, block.id)
      return anchor ? { ...block, anchor } : block
    }),
  }
}

function anchorOf(block: Block | undefined): string {
  return block?.kind === 'heading' ? (block.anchor?.trim() ?? '') : ''
}

/** What the API said about the anchor in a heading, until someone types another. */
export function refusedAnchor(draft: PostDraft, block: Block): string | null {
  const refusal = draft.refusedAnchors[block.id]
  return refusal && refusal.anchor === anchorOf(block) ? refusal.message : null
}

export function hasUnsavedChanges(draft: PostDraft): boolean {
  return contentKey(draft.content) !== contentKey(contentOf(draft.saved))
}

/** Whether saving would move a published post to another address. */
export function movesPublishedPost({ content, saved }: PostDraft): boolean {
  return (
    saved.status === 'published' && content.hasCustomSlug && slugify(content.slug) !== saved.slug
  )
}

/* The changes people make. */

export function setTitle(title: string): Change {
  return (content, saved) => withSlug({ ...content, title }, saved)
}

/** Clearing the slug hands it back to the title. */
export function setSlug(typed: string): Change {
  return (content, saved) => {
    if (typed.trim() !== '') return { ...content, hasCustomSlug: true, slug: typed }
    return content.hasCustomSlug ? withSlug({ ...content, hasCustomSlug: false }, saved) : content
  }
}

/** Turns what someone typed into the slug the API will keep. */
export const tidySlug: Change = (content, saved) => {
  if (!content.hasCustomSlug) return content
  const slug = slugify(content.slug)
  if (slug === content.slug) return content
  return slug ? { ...content, slug } : withSlug({ ...content, hasCustomSlug: false }, saved)
}

export function setFields(fields: Partial<Omit<PostContent, 'title' | 'slug'>>): Change {
  return (content) => ({ ...content, ...fields })
}

/** Alt text as it is typed. It is stored when the post is saved. */
export function withAltDraft(image: PostImage | null, altDraft: string): PostImage | null {
  return image && { ...image, altDraft: altDraft === image.alt ? undefined : altDraft }
}

/** Puts back writing this browser kept. The post may have another slug by now. */
export function restoreContent(kept: PostContent): Change {
  return (_content, saved) => withSlug(kept, saved)
}

/** Changes one block. Nothing happens if it is gone, such as when its upload ends too late. */
export function editBlock<K extends Block['kind']>(
  id: string,
  kind: K,
  change: (block: Extract<Block, { kind: K }>) => Partial<Extract<Block, { kind: K }>>,
): Change {
  return (content) => {
    const index = content.blocks.findIndex((block) => block.id === id && block.kind === kind)
    if (index < 0) return content
    const block = content.blocks[index] as Extract<Block, { kind: K }>
    return { ...content, blocks: content.blocks.with(index, { ...block, ...change(block) }) }
  }
}

export function insertBlock(block: Block, index: number): Change {
  return (content) =>
    content.blocks.length >= MAX_BLOCKS
      ? content
      : { ...content, blocks: content.blocks.toSpliced(index, 0, block) }
}

export function removeBlock(id: string): Change {
  return (content) => ({ ...content, blocks: content.blocks.filter((block) => block.id !== id) })
}

/** Puts a block where another one is, and that one makes room. */
export function moveBlock(id: string, toIndex: number): Change {
  return (content) => {
    const from = content.blocks.findIndex((block) => block.id === id)
    const block = content.blocks[from]
    if (!block || from === toIndex || toIndex < 0 || toIndex >= content.blocks.length) {
      return content
    }
    return { ...content, blocks: content.blocks.toSpliced(from, 1).toSpliced(toIndex, 0, block) }
  }
}

/** Puts several blocks in the place of one. */
export function replaceBlock(id: string, blocks: Block[]): Change {
  return (content) => ({
    ...content,
    blocks: content.blocks.flatMap((block) => (block.id === id ? blocks : [block])),
  })
}
