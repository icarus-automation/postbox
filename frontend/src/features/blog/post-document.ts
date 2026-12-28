import { slugify, slugProblem } from '@/features/blog-terms/blog-terms'
import { ApiError } from '@/lib/api'
import {
  MAX_BLOCKS,
  NEW_POST_ID,
  type Block,
  type BlockKind,
  type EditorPost,
  type HeadingBlock,
  type MediaRef,
  type PostContent,
  type PostImage,
  type RichTextBlock,
  type SavePostBody,
} from './posts'
import { EMPTY_DOC, headingsToBold, plainText, toProseDoc, type ProseNode } from './prose'

const HEADING_MAX_LENGTH = 200

/** What the API calls a post whose title has no letter or digit to make a slug from. */
const FALLBACK_SLUG = 'post'

/** The slug the API makes from a title. */
export function slugFromTitle(title: string): string {
  return slugify(title) || FALLBACK_SLUG
}

/**
 * The slug a draft shows while it follows its title. The API numbers a slug that another post
 * has, as in spring-openings-2. A saved slug like that is still the one the title makes.
 */
export function followingSlug(title: string, savedSlug: string): string {
  const base = slugFromTitle(title)
  return savedSlug === base || new RegExp(`^${base}-\\d+$`).test(savedSlug) ? savedSlug : base
}

/** A block with nothing in it. It keeps its id when the post is saved. */
export function blankBlock(kind: BlockKind): Block {
  const id = crypto.randomUUID()
  switch (kind) {
    case 'rich_text':
      return { id, kind, doc: EMPTY_DOC, html: '' }
    case 'heading':
      return { id, kind, level: 2, text: '' }
    case 'image':
      return { id, kind, image: { media: null } }
    case 'media_text':
      return {
        id,
        kind,
        side: 'image_left',
        image: { media: null },
        heading: null,
        doc: EMPTY_DOC,
        html: '',
      }
    case 'divider':
      return { id, kind }
  }
}

/** A post nobody has saved yet. It opens with a place to write. */
export function blankPost(): EditorPost {
  return {
    id: NEW_POST_ID,
    title: '',
    slug: '',
    hasCustomSlug: false,
    excerpt: '',
    metaTitle: '',
    metaDescription: '',
    ogImage: null,
    coverImage: null,
    category: null,
    tags: [],
    status: 'draft',
    publishedAt: null,
    blocks: [blankBlock('rich_text')],
    updatedAt: '',
  }
}

/** A post from the API, with its text in the shape the editor keeps. */
export function readPost(post: EditorPost): EditorPost {
  return {
    ...post,
    blocks: post.blocks.map((block) =>
      'doc' in block ? { ...block, doc: toProseDoc(block.doc) } : block,
    ),
  }
}

export function saveBody(content: PostContent): SavePostBody {
  return {
    title: content.title.trim(),
    slug: content.hasCustomSlug ? slugify(content.slug) : null,
    excerpt: content.excerpt.trim(),
    metaTitle: content.metaTitle.trim(),
    metaDescription: content.metaDescription.trim(),
    ogImageId: content.ogImage?.id ?? null,
    coverImageId: content.coverImage?.id ?? null,
    categoryId: content.category?.id ?? null,
    tagIds: content.tags.map((tag) => tag.id),
    blocks: content.blocks.map(tidyBlock),
  }
}

function tidyBlock(block: Block): Block {
  switch (block.kind) {
    case 'heading': {
      const { id, kind, level } = block
      const anchor = block.anchor?.trim()
      return { id, kind, level, text: block.text.trim(), ...(anchor && { anchor }) }
    }
    case 'image':
      return { ...block, image: { media: storedImage(block.image.media) } }
    case 'media_text':
      return {
        ...block,
        image: { media: storedImage(block.image.media) },
        heading: block.heading?.trim() || null,
      }
    default:
      return block
  }
}

/** The image as the API knows it. */
function storedImage(image: PostImage | null): MediaRef | null {
  if (!image) return null
  const { id, url, alt, contentType } = image
  return { id, url, alt, contentType }
}

/**
 * Everything a save would change, as text to compare. It leaves out `html`, which follows from
 * the document, and adds the alt text that is still to be stored.
 */
export function contentKey(content: PostContent): string {
  const altEdits = imagesOf(content).map((image) => [image.id, unsavedAlt(image)])
  return JSON.stringify([saveBody(content), altEdits], (key, value: unknown) =>
    key === 'html' ? undefined : value,
  )
}

/** The alt text to store for an image, or null when it already has the right one. */
export function unsavedAlt(image: PostImage): string | null {
  const alt = image.altDraft?.trim()
  return alt && alt !== image.alt ? alt : null
}

export function imagesOf(content: PostContent): PostImage[] {
  const inBlocks = content.blocks.map((block) => ('image' in block ? block.image.media : null))
  return [content.coverImage, content.ogImage, ...inBlocks].filter((image) => image !== null)
}

/** Why the post cannot be saved, or null when it can. */
export function draftProblem(body: SavePostBody, saved: PostContent): string | null {
  if (body.title.length < 1) return 'Add a title.'
  if (body.title.length > 200) return 'Use a shorter title.'
  if (body.slug !== null && slugProblem(body.slug)) {
    return 'Give the link at least one letter or number.'
  }
  if (body.excerpt.length > 500) return 'Use a shorter summary.'
  if (body.metaTitle.length > 200) return 'Use a shorter search title.'
  if (body.metaDescription.length > 500) return 'Use a shorter search description.'
  if (body.blocks.length > MAX_BLOCKS) return 'A post can have at most 100 sections.'

  const headings = body.blocks.filter((block) => block.kind === 'heading')
  if (headings.some((block) => block.text.length < 1)) {
    return 'Add the heading text, or remove the empty heading.'
  }
  if (headings.some((block) => block.text.length > HEADING_MAX_LENGTH)) {
    return 'Use a shorter heading.'
  }
  for (const block of headings) {
    const problem = anchorProblem(block, savedAnchor(saved, block.id))
    if (problem) return problem
  }
  return null
}

/** The anchor the API holds for a heading, which stays until someone types another. */
export function savedAnchor(saved: PostContent, id: string): string | undefined {
  const block = saved.blocks.find((other) => other.id === id)
  return block?.kind === 'heading' ? block.anchor : undefined
}

/**
 * What is wrong with a typed anchor, or null when nothing is. The ones the API makes follow a
 * looser rule, such as `tips--tricks` for "Tips & tricks", so its own is always fine.
 */
export function anchorProblem(block: HeadingBlock, saved: string | undefined): string | null {
  const anchor = block.anchor?.trim() ?? ''
  return anchor === '' || anchor === saved ? null : slugProblem(anchor)
}

/** What the API said about heading anchors, by the id of the heading it is about. */
export function anchorRefusals(error: unknown, blocks: readonly Block[]): Record<string, string> {
  if (!(error instanceof ApiError)) return {}
  const headings = blocks.filter((block) => block.kind === 'heading')
  const refusals: Record<string, string> = {}

  for (const line of error.messages) {
    const match = /blocks(?:\.(\d+)|\[(\d+)\])\.anchor\b/.exec(line)
    const block = match
      ? blocks[Number(match[1] ?? match[2])]
      : /\banchor\b/.test(line) && headings.length === 1
        ? headings[0]
        : undefined
    if (block?.kind !== 'heading') continue
    refusals[block.id] = refusals[block.id] ? `${refusals[block.id]}. ${line}` : line
  }
  return refusals
}

/** Says so when the API numbered the slug because another post has the one on screen. */
export function takenSlugNote(shown: string, saved: string): string | null {
  if (!shown || shown === saved || !/-\d+$/.test(saved)) return null
  return `Another post already uses ${shown}, so this one is ${saved}.`
}

/**
 * A text block cut at its headings, each of which becomes a block of its own. A heading inside a
 * quote or a list, or one too long for a block, stays in the text in bold.
 */
export function splitAtHeadings(block: RichTextBlock): Block[] {
  const pieces: Block[] = []
  let nodes: ProseNode[] = []

  function endText() {
    if (nodes.length === 0) return
    const doc = headingsToBold({ type: 'doc', content: nodes })
    pieces.push({ ...blankBlock('rich_text'), kind: 'rich_text', doc, html: '' })
    nodes = []
  }

  for (const node of block.doc.content) {
    const text = node.type === 'heading' ? plainText(node.content).trim() : ''
    if (node.type !== 'heading' || text === '' || text.length > HEADING_MAX_LENGTH) {
      nodes.push(node)
      continue
    }
    endText()
    pieces.push({ id: crypto.randomUUID(), kind: 'heading', level: node.attrs.level, text })
  }
  endText()
  return pieces
}
