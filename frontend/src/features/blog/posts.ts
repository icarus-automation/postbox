import type { TermRef } from '@/features/blog-terms/blog-terms'
import type { ProseDoc } from './prose'

export type PostStatus = 'draft' | 'published'

/** A row of the post list. The API leaves the blocks out. */
export interface PostSummary {
  id: string
  title: string
  slug: string
  excerpt: string
  category: TermRef | null
  tags: TermRef[]
  status: PostStatus
  publishedAt: string | null
  updatedAt: string
}

export interface PostPage {
  data: PostSummary[]
  meta: { total: number; page: number; limit: number; lastPage: number }
}

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] as const
export type ImageType = (typeof IMAGE_TYPES)[number]

/** An image the API has stored. */
export interface MediaRef {
  id: string
  url: string
  alt: string
  contentType: ImageType
}

/** An image in the editor. */
export interface PostImage extends MediaRef {
  /** Alt text someone typed that is not stored yet. Blank keeps `alt`. */
  altDraft?: string
}

export type ImageSide = 'image_left' | 'image_right'
export type HeadingLevel = 1 | 2 | 3

export interface RichTextBlock {
  id: string
  kind: 'rich_text'
  /** What the text is. The API makes its own `html` from this and ignores the one it is sent. */
  doc: ProseDoc
  html: string
}

export interface HeadingBlock {
  id: string
  kind: 'heading'
  level: HeadingLevel
  text: string
  /** The API makes one on the first save, and keeps it when the text changes later. */
  anchor?: string
}

export interface ImageBlock {
  id: string
  kind: 'image'
  image: { media: PostImage | null }
}

export interface MediaTextBlock {
  id: string
  kind: 'media_text'
  side: ImageSide
  image: { media: PostImage | null }
  heading: string | null
  doc: ProseDoc
  html: string
}

export interface DividerBlock {
  id: string
  kind: 'divider'
}

export type Block = RichTextBlock | HeadingBlock | ImageBlock | MediaTextBlock | DividerBlock
export type BlockKind = Block['kind']

/** The part of a post that people write. */
export interface PostContent {
  title: string
  slug: string
  /** False while the slug is made from the title. A draft's slug follows its title until then. */
  hasCustomSlug: boolean
  excerpt: string
  metaTitle: string
  metaDescription: string
  ogImage: PostImage | null
  coverImage: PostImage | null
  category: TermRef | null
  tags: TermRef[]
  blocks: Block[]
}

/** A whole post, as the API sends it to the editor. */
export interface EditorPost extends PostContent {
  id: string
  status: PostStatus
  publishedAt: string | null
  updatedAt: string
}

/** What the editor sends for a new post and a saved one. Publishing changes the status, not this. */
export interface SavePostBody {
  title: string
  /** A slug someone typed, or null to keep the one made from the title. */
  slug: string | null
  excerpt: string
  metaTitle: string
  metaDescription: string
  ogImageId: string | null
  coverImageId: string | null
  categoryId: string | null
  tagIds: string[]
  blocks: Block[]
}

/** The id in the URL of a post that is not saved yet. */
export const NEW_POST_ID = 'new'

/** The API refuses more of either. */
export const MAX_BLOCKS = 100
export const MAX_TAGS = 50
