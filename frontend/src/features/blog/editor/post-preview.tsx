import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import type { Block, PostContent, PostImage } from '../posts'
import { ProseView } from '../prose-view'

/** The post as a reader gets it, with the changes that are not saved yet. */
export function PostPreview({ content }: { content: PostContent }) {
  const { title, excerpt, category, tags, coverImage, blocks } = content

  return (
    <article
      aria-label="Preview"
      className="mx-auto grid w-full max-w-3xl grid-cols-1 gap-6 py-4 leading-7"
    >
      <div className="grid grid-cols-1 gap-3">
        {category && (
          <p className="text-sm font-medium text-muted-foreground">{category.name}</p>
        )}
        <h1 className="text-4xl leading-tight font-semibold tracking-tight wrap-anywhere">
          {title.trim() || 'Untitled'}
        </h1>
        {excerpt.trim() && (
          <p className="text-lg wrap-anywhere text-muted-foreground">{excerpt}</p>
        )}
        {tags.length > 0 && (
          <ul aria-label="Tags" className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <li key={tag.id}>
                <Badge variant="neutral">{tag.name}</Badge>
              </li>
            ))}
          </ul>
        )}
      </div>
      <PreviewImage image={coverImage} />
      {blocks.map((block) => (
        <PreviewBlock key={block.id} block={block} />
      ))}
    </article>
  )
}

const HEADING_SIZES = { 1: 'text-3xl', 2: 'text-2xl', 3: 'text-xl' }

function PreviewBlock({ block }: { block: Block }) {
  switch (block.kind) {
    case 'rich_text':
      return <ProseView doc={block.doc} />
    case 'heading': {
      const Heading = `h${block.level}` as const
      return (
        <Heading
          className={cn(
            'font-semibold tracking-tight wrap-anywhere',
            HEADING_SIZES[block.level],
          )}
        >
          {block.text}
        </Heading>
      )
    }
    case 'image':
      return <PreviewImage image={block.image.media} />
    case 'media_text':
      return (
        <div className="grid grid-cols-1 items-start gap-6 md:grid-cols-2">
          <div className={cn(block.side === 'image_right' && 'md:order-last')}>
            <PreviewImage image={block.image.media} />
          </div>
          <div className="grid min-w-0 grid-cols-1 gap-3">
            {block.heading?.trim() && (
              <h2 className="text-2xl font-semibold tracking-tight wrap-anywhere">
                {block.heading}
              </h2>
            )}
            <ProseView doc={block.doc} />
          </div>
        </div>
      )
    case 'divider':
      return <hr />
  }
}

function PreviewImage({ image }: { image: PostImage | null }) {
  if (!image) return null
  return (
    <img
      src={image.url}
      alt={image.altDraft?.trim() || image.alt}
      className="max-h-128 w-full rounded-lg object-contain"
    />
  )
}
