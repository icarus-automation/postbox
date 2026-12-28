import { describe, expect, it } from 'vitest'
import { PHOTO, POST } from '@/test/fixtures'
import { blankBlock, blankPost } from './post-document'
import {
  contentOf,
  draftReducer,
  editBlock,
  hasUnsavedChanges,
  insertBlock,
  moveBlock,
  movesPublishedPost,
  openDraft,
  refusedAnchor,
  removeBlock,
  setFields,
  setSlug,
  setTitle,
  tidySlug,
  type Change,
  type DraftAction,
  type PostDraft,
} from './post-draft'
import type { EditorPost, HeadingBlock, ImageBlock } from './posts'

const run = (draft: PostDraft, ...actions: DraftAction[]) => actions.reduce(draftReducer, draft)
/** Each edit is far enough from the last one to undo by itself. */
let clock = 0
const edit = (change: Change, key?: string): DraftAction => ({
  type: 'edit',
  change,
  key,
  at: (clock += 10_000),
})
const quick = (change: Change, key?: string): DraftAction => ({
  type: 'edit',
  change,
  key,
  at: (clock += 50),
})
const UNDO: DraftAction = { type: 'undo' }
const REDO: DraftAction = { type: 'redo' }
const ids = (draft: PostDraft) => draft.content.blocks.map((block) => block.id)

const ORDER = ['block-text', 'block-heading', 'block-image', 'block-both', 'block-divider']

describe('the order of blocks', () => {
  it('inserts before, between and after the others', () => {
    const block = blankBlock('divider')
    const at = (index: number) => ids(run(openDraft(POST), edit(insertBlock(block, index))))
    expect(at(0)).toEqual([block.id, ...ORDER])
    expect(at(2)).toEqual([...ORDER.slice(0, 2), block.id, ...ORDER.slice(2)])
    expect(at(5)).toEqual([...ORDER, block.id])
  })

  it('moves a block down and up', () => {
    const down = run(openDraft(POST), edit(moveBlock('block-text', 3)))
    expect(ids(down)).toEqual([
      'block-heading',
      'block-image',
      'block-both',
      'block-text',
      'block-divider',
    ])
    expect(ids(run(down, edit(moveBlock('block-text', 0))))).toEqual(ORDER)
  })

  it('changes nothing for a move that goes nowhere', () => {
    const draft = openDraft(POST)
    expect(run(draft, edit(moveBlock('block-text', 0)))).toBe(draft)
    expect(run(draft, edit(moveBlock('block-text', 5)))).toBe(draft)
    expect(run(draft, edit(moveBlock('gone', 1)))).toBe(draft)
  })

  it('stops at 100 blocks', () => {
    const blocks = Array.from({ length: 100 }, () => blankBlock('divider'))
    const draft = openDraft({ ...POST, blocks })
    expect(run(draft, edit(insertBlock(blankBlock('divider'), 0)))).toBe(draft)
  })
})

describe('undo and redo', () => {
  it('take back an insert, a move and a removal in turn, and bring them back', () => {
    const block = blankBlock('heading')
    const done = run(
      openDraft(POST),
      edit(insertBlock(block, 1)),
      edit(moveBlock(block.id, 0)),
      edit(removeBlock('block-divider')),
    )
    const after = [block.id, ...ORDER.slice(0, 4)]
    expect(ids(done)).toEqual(after)

    expect(ids(run(done, UNDO))).toEqual([block.id, ...ORDER])
    expect(ids(run(done, UNDO, UNDO))).toEqual(['block-text', block.id, ...ORDER.slice(1)])
    expect(ids(run(done, UNDO, UNDO, UNDO))).toEqual(ORDER)
    expect(ids(run(done, UNDO, UNDO, UNDO, REDO, REDO, REDO))).toEqual(after)
  })

  it('do nothing with nothing to undo or redo', () => {
    const draft = openDraft(POST)
    expect(run(draft, UNDO)).toBe(draft)
    expect(run(draft, REDO)).toBe(draft)
  })

  it('treat quick typing in one field as one step', () => {
    const typed = run(
      openDraft(POST),
      edit(setTitle('A'), 'title'),
      quick(setTitle('AB'), 'title'),
      quick(setTitle('ABC'), 'title'),
    )
    expect(typed.past).toHaveLength(1)
    expect(run(typed, UNDO).content.title).toBe('Choosing a POS')

    // A pause, or another field, starts a new step.
    expect(run(typed, edit(setTitle('ABCD'), 'title'), UNDO).content.title).toBe('ABC')
    const other = run(typed, quick(setFields({ excerpt: 'x' }), 'excerpt'), UNDO)
    expect(other.content).toMatchObject({ title: 'ABC', excerpt: POST.excerpt })
  })

  it('do not join typing after an undo to the typing before it', () => {
    const draft = run(
      openDraft(POST),
      edit(setTitle('One'), 'title'),
      edit(setTitle('Two'), 'title'),
      UNDO,
      quick(setTitle('Three'), 'title'),
    )
    expect(run(draft, UNDO).content.title).toBe('One')
  })

  it('forget what was undone once there is a new edit', () => {
    const draft = run(openDraft(POST), edit(setTitle('One')), UNDO, edit(setTitle('Two')))
    expect(draft.future).toEqual([])
  })
})

describe('the slug', () => {
  const published: EditorPost = { ...POST, status: 'published' }

  it('follows the title of a draft until someone types one', () => {
    const typed = run(openDraft(blankPost()), edit(setTitle('Split bills')))
    expect(typed.content.slug).toBe('split-bills')

    const custom = run(typed, edit(setSlug('Mine!')), { type: 'tidy', change: tidySlug })
    expect(custom.content).toMatchObject({ slug: 'mine', hasCustomSlug: true })
    expect(run(custom, edit(setTitle('Other'))).content.slug).toBe('mine')
    expect(run(custom, edit(setSlug(''))).content).toMatchObject({
      slug: 'split-bills',
      hasCustomSlug: false,
    })
  })

  it('stays put for a published post, and warns before it moves', () => {
    const titled = run(openDraft(published), edit(setTitle('New name')))
    expect(titled.content.slug).toBe('choosing-a-pos')
    expect(movesPublishedPost(titled)).toBe(false)
    expect(movesPublishedPost(run(titled, edit(setSlug('new-name'))))).toBe(true)
    expect(movesPublishedPost(run(titled, edit(setSlug('choosing-a-pos'))))).toBe(false)
  })
})

describe('a save', () => {
  const heading: HeadingBlock = { id: 'new-heading', kind: 'heading', level: 2, text: 'Prices' }
  const added = run(openDraft(POST), edit(insertBlock(heading, 0)))
  const post: EditorPost = {
    ...POST,
    slug: 'choosing-a-pos-2',
    updatedAt: '2026-10-02T10:00:00.000Z',
    blocks: [{ ...heading, anchor: 'prices' }, ...POST.blocks],
  }

  it('leaves nothing unsaved, and keeps the history', () => {
    const saved = run(added, { type: 'saved', sent: added.content, post })
    expect(hasUnsavedChanges(added)).toBe(true)
    expect(hasUnsavedChanges(saved)).toBe(false)
    expect(saved.content).toEqual(contentOf(post))
    expect(ids(run(saved, UNDO))).toEqual(ORDER)
  })

  it('keeps what was typed while it was out, with the anchors and slug it made', () => {
    const typed = run(added, edit(setFields({ excerpt: 'Typed later' })))
    const saved = run(typed, { type: 'saved', sent: added.content, post })
    expect(saved.content).toMatchObject({ excerpt: 'Typed later', slug: 'choosing-a-pos-2' })
    expect(saved.content.blocks[0]).toMatchObject({ anchor: 'prices' })
    expect(hasUnsavedChanges(saved)).toBe(true)
  })

  it('keeps an anchor when the heading text changes and the change is undone', () => {
    const saved = run(added, { type: 'saved', sent: added.content, post })
    const renamed = run(
      saved,
      edit(editBlock('new-heading', 'heading', () => ({ text: 'What it costs' }))),
    )
    expect(renamed.content.blocks[0]).toMatchObject({ text: 'What it costs', anchor: 'prices' })
    expect(run(renamed, UNDO).content.blocks[0]).toMatchObject({ text: 'Prices', anchor: 'prices' })
  })

  it('shows a refused anchor until someone types another', () => {
    const sent = run(
      openDraft(POST),
      edit(editBlock('block-heading', 'heading', () => ({ anchor: 'taken' }))),
    )
    const refused = run(sent, {
      type: 'anchors-refused',
      refusals: { 'block-heading': 'Heading anchor is invalid' },
      sent: sent.content,
    })
    const block = (draft: PostDraft) => draft.content.blocks[1] ?? blankBlock('divider')
    expect(refusedAnchor(refused, block(refused))).toBe('Heading anchor is invalid')

    const other = run(
      refused,
      edit(editBlock('block-heading', 'heading', () => ({ anchor: 'free' }))),
    )
    expect(refusedAnchor(other, block(other))).toBeNull()
  })
})

describe('images stored again with new alt text', () => {
  it('replace the edited one everywhere, history included', () => {
    const typed = run(
      openDraft(POST),
      edit(
        editBlock('block-image', 'image', () => ({
          image: { media: { ...PHOTO, altDraft: 'Two baristas' } },
        })),
      ),
      edit(setTitle('Later')),
    )
    const copy = { ...PHOTO, id: 'media-9', alt: 'Two baristas' }
    const stored = run(typed, {
      type: 'images-stored',
      stored: new Map([[`media-1 Two baristas`, copy]]),
    })
    const image = (draft: PostDraft) => (draft.content.blocks[2] as ImageBlock).image.media

    expect(image(stored)).toEqual(copy)
    expect(image(run(stored, UNDO))).toEqual(copy)
    expect(image(run(stored, UNDO, UNDO))).toEqual(PHOTO)
  })
})
