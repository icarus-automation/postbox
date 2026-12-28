import { cleanup, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred, json, type RecordedRequest } from '@/test/api-mock'
import { POST } from '@/test/fixtures'
import {
  blocks,
  button,
  mockPostApi,
  openPost,
  savedPost,
  slug,
  textBox,
  title,
  writeAtEnd,
} from '@/test/post-editor'
import { renderApp } from '@/test/render-app'
import { draftKey, readDraft } from '../post-draft-storage'
import type { SavePostBody } from '../posts'

let api: ReturnType<typeof mockPostApi>

beforeEach(() => {
  api = mockPostApi()
})

const lastBody = (route: string) => api.to(route).at(-1)?.body as SavePostBody

const KEY = draftKey('org-1', 'user-1', 'post-1')
const NEW_KEY = draftKey('org-1', 'user-1', 'new')

describe('opening a post', () => {
  it('shows the post, its settings and where it stands', async () => {
    await openPost()
    expect(title()).toHaveValue('Choosing a POS')
    expect(slug()).toHaveValue('choosing-a-pos')
    expect(blocks()).toEqual(['Text', 'Heading', 'Image', 'Image and text', 'Divider'])
    expect(textBox()).toHaveTextContent('Start small.')
    expect(screen.getByRole('textbox', { name: 'Section text' })).toHaveTextContent('Ask about it.')
    expect(screen.getByRole('textbox', { name: /Excerpt/ })).toHaveValue('What to look for.')
    expect(button('Remove Guides')).toBeInTheDocument()
    expect(button('Remove POS')).toBeInTheDocument()
    expect(screen.getByText('Draft')).toBeInTheDocument()
    expect(screen.getByText(/^Saved Oct 1, 2026/)).toBeInTheDocument()
    expect(button('Undo')).toBeDisabled()
    expect(button('Redo')).toBeDisabled()
  })

  it('says so when there is no such post', async () => {
    renderApp('/blog/gone')
    expect(await screen.findByRole('heading', { name: 'Post not found' })).toBeInTheDocument()
  })

  it('starts a new post with one place to write', async () => {
    await openPost('/blog/new')
    expect(screen.getByText('Not saved yet')).toBeInTheDocument()
    expect(blocks()).toEqual(['Text'])
    expect(api.requests.some(({ path }) => path === '/blog/posts/new')).toBe(false)
  })
})

describe('saving', () => {
  it('creates a post, moves to its address and keeps the undo history', async () => {
    const { user, currentUrl } = await openPost('/blog/new?status=draft')
    await user.type(title(), 'Split bills')
    expect(slug()).toHaveValue('split-bills')
    writeAtEnd('Hello')

    await user.click(button('Save draft'))
    await waitFor(() => expect(currentUrl()).toBe('/blog/post-9?status=draft'))
    expect(lastBody('POST /blog/posts')).toMatchObject({
      title: 'Split bills',
      slug: null,
      categoryId: null,
      blocks: [{ kind: 'rich_text', doc: { content: [{ content: [{ text: 'Hello' }] }] } }],
    })
    expect(await screen.findByText('Draft saved')).toBeInTheDocument()
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument()

    await user.click(button('Undo'))
    expect(textBox()).toHaveTextContent('')
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument()
  })

  it.each(['{Control>}s{/Control}', '{Meta>}s{/Meta}'])('answers to %s', async (keys) => {
    const { user } = await openPost()
    await user.type(title(), '!')
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument()
    await user.keyboard(keys)
    await waitFor(() => expect(api.to('PUT /blog/posts/post-1')).toHaveLength(1))
    expect(lastBody('PUT /blog/posts/post-1').title).toBe('Choosing a POS!')
    await waitFor(() => expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument())
  })

  it('sends nothing without a title', async () => {
    const { user } = await openPost()
    await user.clear(title())
    await user.click(button('Save draft'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Add a title.')
    expect(api.to('PUT /blog/posts/post-1')).toHaveLength(0)
  })

  it('keeps the writing when the API refuses it', async () => {
    api.on('PUT /blog/posts/post-1', () => json({ message: 'No room left' }, 400))
    const { user } = await openPost()
    await user.type(title(), '!')
    await user.click(button('Save draft'))
    expect(await screen.findByRole('alert')).toHaveTextContent('No room left')
    expect(title()).toHaveValue('Choosing a POS!')
    expect(readDraft(KEY)?.content.title).toBe('Choosing a POS!')
  })

  it('leaves a cleared slug empty until the person moves on', async () => {
    const { user } = await openPost()
    await user.clear(slug())
    expect(slug()).toHaveValue('')
    await user.tab()
    expect(slug()).toHaveValue('choosing-a-pos')
    expect(button('Undo')).toBeDisabled()
  })

  it('says which slug a post got when another has the one on screen', async () => {
    api.on('PUT /blog/posts/post-1', (request: RecordedRequest) => savedPost(request, { slug: 'news-2' }))
    const { user } = await openPost()
    await user.clear(slug())
    await user.type(slug(), 'News')
    await user.tab()
    expect(slug()).toHaveValue('news')

    await user.click(button('Save draft'))
    expect(await screen.findByText(/Another post already uses news/)).toHaveTextContent('news-2')
    expect(slug()).toHaveValue('news-2')
  })

  it('saves before it publishes', async () => {
    api.on('POST /blog/posts/post-1/publish', { ...POST, title: 'New', status: 'published' })
    const { user } = await openPost()
    await user.clear(title())
    await user.type(title(), 'New')
    await user.click(button('Publish'))
    expect(await screen.findByRole('button', { name: 'Update' })).toBeInTheDocument()
    const writes = api.requests.filter(({ method }) => method !== 'GET')
    expect(writes.map(({ method, path }) => `${method} ${path}`)).toEqual([
      'PUT /blog/posts/post-1',
      'POST /blog/posts/post-1/publish',
    ])
  })
})

describe('a published post', () => {
  beforeEach(() => {
    api.on('GET /blog/posts/post-1', { ...POST, status: 'published' })
  })

  it('warns before its address changes', async () => {
    const { user } = await openPost()
    await user.type(title(), ' today')
    expect(slug()).toHaveValue('choosing-a-pos')
    expect(screen.queryByText('Old links will break')).not.toBeInTheDocument()
    await user.type(slug(), '-today')
    expect(screen.getByRole('alert')).toHaveTextContent('This post is live at /choosing-a-pos')
  })

  it('asks before it is unpublished', async () => {
    api.on('POST /blog/posts/post-1/unpublish', POST)
    const { user } = await openPost()
    await user.click(button('Unpublish'))
    const dialog = await screen.findByRole('dialog', { name: 'Unpublish this post?' })
    await user.click(within(dialog).getByRole('button', { name: 'Unpublish' }))
    expect(await screen.findByRole('button', { name: 'Publish' })).toBeInTheDocument()
    expect(api.to('POST /blog/posts/post-1/unpublish')).toHaveLength(1)
  })
})

describe('leaving with unsaved changes', () => {
  it('asks first, and forgets them once the person says so', async () => {
    const { user, currentUrl } = await openPost()
    await user.type(title(), '!')
    await waitFor(() => expect(readDraft(KEY)).not.toBeNull())

    await user.click(screen.getByRole('link', { name: 'Back to blog' }))
    await user.click(await screen.findByRole('button', { name: 'Keep editing' }))
    expect(currentUrl()).toBe('/blog/post-1')
    expect(title()).toHaveValue('Choosing a POS!')

    await user.click(screen.getByRole('link', { name: 'Back to blog' }))
    await user.click(await screen.findByRole('button', { name: 'Leave without saving' }))
    await waitFor(() => expect(currentUrl()).toBe('/blog'))
    expect(readDraft(KEY)).toBeNull()
  })

  it('does not ask when there are none', async () => {
    const { user, currentUrl } = await openPost()
    await user.click(screen.getByRole('link', { name: 'Back to blog' }))
    await waitFor(() => expect(currentUrl()).toBe('/blog'))
  })
})

describe('recovering a draft', () => {
  /** Leaves a draft behind, as a tab that closed without saving does. */
  async function leaveDraft() {
    const first = await openPost()
    await first.user.type(title(), '!')
    writeAtEnd(' Then grow.')
    window.dispatchEvent(new Event('pagehide'))
    const kept = localStorage.getItem(KEY)
    if (!kept) throw new Error('Nothing was kept')
    cleanup()
    return kept
  }

  async function reopen(kept: string) {
    localStorage.clear()
    localStorage.setItem(KEY, kept)
    return openPost()
  }

  const offer = () => screen.queryByRole('region', { name: 'Unsaved changes from earlier' })

  it('restores it, and undo takes that back', async () => {
    const kept = await leaveDraft()
    const { user } = await reopen(kept)

    expect(offer()).toBeInTheDocument()
    expect(title()).toHaveValue('Choosing a POS')
    await user.click(button('Restore'))
    expect(title()).toHaveValue('Choosing a POS!')
    expect(textBox()).toHaveTextContent('Start small. Then grow.')
    expect(offer()).not.toBeInTheDocument()

    await user.click(button('Undo'))
    expect(title()).toHaveValue('Choosing a POS')
  })

  it('discards it', async () => {
    const kept = await leaveDraft()
    const { user } = await reopen(kept)
    await user.click(button('Discard'))
    expect(offer()).not.toBeInTheDocument()
    expect(localStorage.getItem(KEY)).toBeNull()
    expect(title()).toHaveValue('Choosing a POS')
  })

  it('clears it once the post is saved', async () => {
    const { user } = await openPost()
    await user.type(title(), '!')
    await waitFor(() => expect(readDraft(KEY)?.content.title).toBe('Choosing a POS!'))
    await user.click(button('Save draft'))
    await waitFor(() => expect(readDraft(KEY)).toBeNull())
  })

  it('clears the one of a new post, which has its own key by then', async () => {
    const { user, currentUrl } = await openPost('/blog/new')
    await user.type(title(), 'Fresh')
    await waitFor(() => expect(readDraft(NEW_KEY)?.content.title).toBe('Fresh'))
    await user.click(button('Save draft'))
    await waitFor(() => expect(currentUrl()).toBe('/blog/post-9'))
    expect(localStorage.getItem(NEW_KEY)).toBeNull()
  })

  it('keeps what is typed while a save is out', async () => {
    const reply = deferred<undefined>()
    api.on('PUT /blog/posts/post-1', async (request: RecordedRequest) => {
      await reply.promise
      return savedPost(request)
    })
    const { user } = await openPost()
    await user.type(title(), '!')
    await user.click(button('Save draft'))
    await user.type(title(), '?')
    reply.resolve(undefined)
    await waitFor(() => expect(button('Save draft')).toBeEnabled())
    expect(title()).toHaveValue('Choosing a POS!?')
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument()
    await waitFor(() => expect(readDraft(KEY)?.content.title).toBe('Choosing a POS!?'))
  })

  it('makes no offer for something it cannot read, or that was saved after all', async () => {
    localStorage.setItem(KEY, '{"content":{"title":4}}')
    await openPost()
    expect(offer()).not.toBeInTheDocument()
  })

  it('goes on without storage', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Full')
    })
    const { user } = await openPost()
    await user.type(title(), '!')
    await user.click(button('Save draft'))
    expect(await screen.findByText('Draft saved')).toBeInTheDocument()
    vi.restoreAllMocks()
  })
})
