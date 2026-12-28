import { describe, expect, it } from 'vitest'
import { ApiError } from '@/lib/api'
import { PHOTO, POST } from '@/test/fixtures'
import {
  anchorRefusals,
  blankBlock,
  blankPost,
  contentKey,
  draftProblem,
  followingSlug,
  readPost,
  saveBody,
  splitAtHeadings,
  takenSlugNote,
} from './post-document'
import type { Block, HeadingBlock, PostContent, RichTextBlock } from './posts'
import { EMPTY_DOC, headingsToBold, toProseDoc } from './prose'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

const heading = (rest: Partial<HeadingBlock> = {}): HeadingBlock => ({
  id: 'h1',
  kind: 'heading',
  level: 2,
  text: 'Prices',
  ...rest,
})
const withBlocks = (...blocks: Block[]): PostContent => ({ ...POST, blocks })
const problemOf = (content: PostContent, saved: PostContent = blankPost()) =>
  draftProblem(saveBody(content), saved)

describe('a new block', () => {
  it.each(['rich_text', 'heading', 'image', 'media_text', 'divider'] as const)(
    'of kind %s has its own id',
    (kind) => {
      const block = blankBlock(kind)
      expect(block.kind).toBe(kind)
      expect(block.id).toMatch(UUID)
      expect(blankBlock(kind).id).not.toBe(block.id)
    },
  )
})

describe('what a save sends', () => {
  it('keeps the id, kind and fields of all five kinds', () => {
    expect(saveBody(readPost(POST)).blocks).toEqual(POST.blocks)
  })

  it('sends ids in place of the terms and images around the post', () => {
    expect(saveBody({ ...POST, coverImage: PHOTO, ogImage: { ...PHOTO, id: 'media-2' } })).toEqual({
      title: 'Choosing a POS',
      slug: null,
      excerpt: 'What to look for.',
      metaTitle: '',
      metaDescription: '',
      ogImageId: 'media-2',
      coverImageId: 'media-1',
      categoryId: 'cat-guides',
      tagIds: ['tag-pos'],
      blocks: POST.blocks,
    })
  })

  it('sends a slug only when someone typed it', () => {
    expect(saveBody({ ...POST, slug: 'Café Tips!', hasCustomSlug: true }).slug).toBe('cafe-tips')
    expect(saveBody(POST).slug).toBeNull()
  })

  it('leaves the editor-only parts out', () => {
    const { blocks } = saveBody(
      withBlocks(
        heading({ text: '  Prices ', anchor: '  ' }),
        { id: 'i1', kind: 'image', image: { media: { ...PHOTO, altDraft: 'New words' } } },
        { ...(blankBlock('media_text') as Extract<Block, { kind: 'media_text' }>), heading: '  ' },
      ),
    )
    expect(blocks[0]).toEqual({ id: 'h1', kind: 'heading', level: 2, text: 'Prices' })
    expect(blocks[1]).toEqual({ id: 'i1', kind: 'image', image: { media: PHOTO } })
    expect(blocks[2]).toMatchObject({ heading: null, side: 'image_left', doc: EMPTY_DOC })
  })
})

describe('what stops a save', () => {
  it('lets all five kinds through', () => {
    expect(problemOf(POST, POST)).toBeNull()
    const kinds = ['rich_text', 'image', 'media_text', 'divider'] as const
    expect(problemOf(withBlocks(...kinds.map(blankBlock), heading()))).toBeNull()
  })

  it.each([
    ['no title', { title: '  ' }, 'Add a title.'],
    ['a long title', { title: 'x'.repeat(201) }, 'Use a shorter title.'],
    [
      'a slug with nothing in it',
      { slug: '!!!', hasCustomSlug: true },
      'Give the link at least one letter or number.',
    ],
    ['a long summary', { excerpt: 'x'.repeat(501) }, 'Use a shorter summary.'],
    ['a long search title', { metaTitle: 'x'.repeat(201) }, 'Use a shorter search title.'],
    [
      'a long search description',
      { metaDescription: 'x'.repeat(501) },
      'Use a shorter search description.',
    ],
    [
      'an empty heading',
      { blocks: [heading({ text: ' ' })] },
      'Add the heading text, or remove the empty heading.',
    ],
    ['a long heading', { blocks: [heading({ text: 'x'.repeat(201) })] }, 'Use a shorter heading.'],
    [
      'more than 100 blocks',
      { blocks: Array.from({ length: 101 }, () => blankBlock('divider')) },
      'A post can have at most 100 sections.',
    ],
  ])('%s', (_name, change, message) => {
    expect(problemOf({ ...POST, ...change })).toBe(message)
  })

  it('takes exactly 100 blocks', () => {
    const blocks = Array.from({ length: 100 }, () => blankBlock('divider'))
    expect(problemOf(withBlocks(...blocks))).toBeNull()
  })
})

describe('heading anchors', () => {
  it('stay the same when the text changes', () => {
    const [block] = saveBody(withBlocks(heading({ text: 'New words', anchor: 'prices' }))).blocks
    expect(block).toMatchObject({ text: 'New words', anchor: 'prices' })
  })

  it('refuse a typed one that is not a slug', () => {
    expect(problemOf(withBlocks(heading({ anchor: 'Not a slug' })))).toBe(
      'Use lowercase letters, numbers, and single hyphens.',
    )
  })

  it.each(['tips--tricks', 'café-hours', 'foo_bar'])(
    'accept %s back when the API made it, and only then',
    (anchor) => {
      const content = withBlocks(heading({ anchor }))
      expect(problemOf(content, content)).toBeNull()
      expect(problemOf(content)).not.toBeNull()
    },
  )

  it('match a refusal to its heading', () => {
    const refused = (...messages: string[]) =>
      new ApiError(400, { statusCode: 400, message: messages })
    const two: Block[] = [blankBlock('divider'), heading(), heading({ id: 'h2' })]

    expect(anchorRefusals(refused('blocks.2.anchor must be a slug'), two)).toEqual({
      h2: 'blocks.2.anchor must be a slug',
    })
    // With one heading there is no doubt which one it means.
    expect(anchorRefusals(refused('Heading anchor is invalid'), two.slice(0, 2))).toEqual({
      h1: 'Heading anchor is invalid',
    })
    expect(anchorRefusals(refused('Heading anchor is invalid'), two)).toEqual({})
    expect(anchorRefusals(refused('Title is too long'), two)).toEqual({})
  })
})

describe('text from the API', () => {
  const link = (mark: unknown) => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'here', marks: [mark] }] }],
  })

  it('keeps the address of a link, which TipTap looks for in another place', () => {
    const expected = link({ type: 'link', attrs: { href: 'https://example.com' } })
    expect(toProseDoc(link({ type: 'link', href: 'https://example.com' }))).toEqual(expected)
    expect(toProseDoc(expected)).toEqual(expected)
  })

  it('drops a link that is not a web address, and keeps its words', () => {
    expect(toProseDoc(link({ type: 'link', attrs: { href: 'javascript:alert(1)' } }))).toEqual({
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'here' }] }],
    })
  })

  const withHeading: RichTextBlock = {
    id: 'old',
    kind: 'rich_text',
    html: '',
    doc: toProseDoc({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Before' }] },
        { type: 'heading', level: 1, content: [{ type: 'text', text: 'Middle' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'After' }] },
      ],
    }),
  }

  it('splits at its headings into blocks', () => {
    expect(splitAtHeadings(withHeading)).toMatchObject([
      { kind: 'rich_text', doc: { content: [{ content: [{ text: 'Before' }] }] } },
      { kind: 'heading', level: 1, text: 'Middle' },
      { kind: 'rich_text', doc: { content: [{ content: [{ text: 'After' }] }] } },
    ])
  })

  it('can turn its headings bold instead', () => {
    expect(headingsToBold(withHeading.doc).content[1]).toEqual({
      type: 'paragraph',
      content: [{ type: 'text', text: 'Middle', marks: [{ type: 'bold' }] }],
    })
  })
})

describe('slugs', () => {
  it('follow the title, and keep the number the API added', () => {
    expect(followingSlug('Spring openings', '')).toBe('spring-openings')
    expect(followingSlug('Spring openings', 'spring-openings-2')).toBe('spring-openings-2')
    expect(followingSlug('Autumn', 'spring-openings-2')).toBe('autumn')
    expect(followingSlug('!!!', '')).toBe('post')
  })

  it('say so when another post has the one on screen', () => {
    expect(takenSlugNote('news', 'news-2')).toBe(
      'Another post already uses news, so this one is news-2.',
    )
    expect(takenSlugNote('news', 'news')).toBeNull()
  })
})

describe('telling whether anything changed', () => {
  it('ignores html, and counts alt text that is not stored', () => {
    const image = (altDraft?: string): Block => ({
      id: 'i1',
      kind: 'image',
      image: { media: { ...PHOTO, altDraft } },
    })
    const text = POST.blocks[0] as RichTextBlock

    expect(contentKey(withBlocks({ ...text, html: 'other' }))).toBe(contentKey(withBlocks(text)))
    expect(contentKey(withBlocks(image('New')))).not.toBe(contentKey(withBlocks(image())))
    // Blank keeps the alt text there is, so there is nothing to save.
    expect(contentKey(withBlocks(image(' ')))).toBe(contentKey(withBlocks(image())))
  })
})
