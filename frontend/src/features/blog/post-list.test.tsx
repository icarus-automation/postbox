import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { json, mockApi } from '@/test/api-mock'
import { ADMITTED, CATEGORIES, POST, postPage, postSummary, TAGS } from '@/test/fixtures'
import { renderApp } from '@/test/render-app'

let api: ReturnType<typeof mockApi>

beforeEach(() => {
  api = mockApi({
    'GET /workspaces/admission': ADMITTED,
    'GET /blog/posts': postPage(),
    'GET /blog/posts/post-1': POST,
    'GET /blog/categories': CATEGORIES,
    'GET /blog/tags': TAGS,
  })
})

const tabs = () => screen.getByRole('navigation', { name: 'Filter posts by status' })
const tab = (name: string) => within(tabs()).getByRole('link', { name })
const searchBox = () => screen.getByRole('searchbox', { name: 'Search post titles' })
const lastRequest = () => Object.fromEntries(api.to('GET /blog/posts').at(-1)?.search ?? [])

async function open(url = '/blog') {
  const app = renderApp(url)
  await screen.findByRole('table', { name: 'Posts' })
  return app
}

describe('what the URL asks for', () => {
  it.each([
    ['/blog', {}],
    ['/blog?status=draft', { status: 'draft' }],
    ['/blog?status=published', { status: 'published' }],
    ['/blog?status=archived', {}],
    ['/blog?category=guides&tag=pos', { category: 'guides', tag: 'pos' }],
    // The API refuses anything that is not a slug, so it is no filter.
    ['/blog?category=Not%20a%20slug&tag=--', {}],
    ['/blog?search=%20cafe%20tips%20', { search: 'cafe tips' }],
    ['/blog?search=%20', {}],
    // Numbers are text here, however the URL is read.
    ['/blog?search=2026&tag=2026', { search: '2026', tag: '2026' }],
    ['/blog?page=0', {}],
    ['/blog?page=x', {}],
  ])('%s asks the API for %o', async (url, params) => {
    await open(url)
    expect(api.to('GET /blog/posts')).toHaveLength(1)
    expect(lastRequest()).toEqual({ limit: '20', page: '1', ...params })
  })

  it('asks for a later page', async () => {
    api.on('GET /blog/posts', postPage(undefined, { total: 45, page: 2, lastPage: 3 }))
    await open('/blog?page=2')
    expect(lastRequest()).toEqual({ limit: '20', page: '2' })
  })
})

describe('the filters', () => {
  beforeEach(() => {
    api.on('GET /blog/posts', postPage(undefined, { total: 45, page: 2, lastPage: 3 }))
  })

  it('switch the status, keep the others and go back to page 1', async () => {
    const { user, currentUrl } = await open('/blog?category=guides&search=pos&page=2')
    expect(tab('All posts')).toHaveAttribute('aria-current', 'page')

    await user.click(tab('Drafts'))
    expect(currentUrl()).toBe('/blog?category=guides&search=pos&status=draft')
    expect(tab('Drafts')).toHaveAttribute('aria-current', 'page')
    expect(tab('All posts')).not.toHaveAttribute('aria-current')

    await user.click(tab('All posts'))
    expect(currentUrl()).toBe('/blog?category=guides&search=pos')
  })

  it.each([
    ['Category', 'Guides', 'category=guides', 'All categories'],
    ['Tag', 'POS', 'tag=pos', 'All tags'],
  ])('narrow the list to one %s and back', async (label, name, param, all) => {
    const { user, currentUrl } = await open('/blog?status=draft&page=2')

    await user.click(screen.getByRole('combobox', { name: label }))
    await user.click(await screen.findByRole('option', { name }))
    await waitFor(() => expect(currentUrl()).toBe(`/blog?status=draft&${param}`))
    expect(screen.getByRole('combobox', { name: label })).toHaveTextContent(name)

    await user.click(screen.getByRole('combobox', { name: label }))
    await user.click(await screen.findByRole('option', { name: all }))
    await waitFor(() => expect(currentUrl()).toBe('/blog?status=draft'))
  })

  it('show a slug from an old link that no category has', async () => {
    await open('/blog?category=gone')
    expect(screen.getByRole('combobox', { name: 'Category' })).toHaveTextContent('gone')
  })

  it('search titles on Enter, and clear the search the same way', async () => {
    const { user, currentUrl } = await open('/blog?tag=pos&page=2')

    await user.type(searchBox(), '  split bills ')
    expect(currentUrl()).toBe('/blog?tag=pos&page=2')
    await user.keyboard('{Enter}')
    await waitFor(() => expect(currentUrl()).toBe('/blog?tag=pos&search=split+bills'))
    await waitFor(() => expect(lastRequest()).toMatchObject({ search: 'split bills', page: '1' }))
    expect(searchBox()).toHaveValue('split bills')

    await user.clear(searchBox())
    await user.keyboard('{Enter}')
    await waitFor(() => expect(currentUrl()).toBe('/blog?tag=pos'))
  })

  it('put the search from the URL in its box, and follow it back', async () => {
    const { router } = await open('/blog?search=cafe')
    expect(searchBox()).toHaveValue('cafe')
    await router.navigate({ to: '/blog', search: {} })
    await waitFor(() => expect(searchBox()).toHaveValue(''))
  })
})

describe('the table', () => {
  it('shows what each post is and where it stands', async () => {
    const tags = ['One', 'Two', 'Three', 'Four', 'Five'].map((name) => ({
      id: name,
      name,
      slug: name.toLowerCase(),
    }))
    api.on(
      'GET /blog/posts',
      postPage([
        postSummary({ tags }),
        postSummary({ id: 'post-2', title: 'Live', status: 'published', category: null, tags: [] }),
      ]),
    )
    await open()

    const draft = screen.getByRole('row', { name: /Choosing a POS/ })
    expect(draft).toHaveTextContent('/choosing-a-pos')
    expect(draft).toHaveTextContent('Guides')
    expect(draft).toHaveTextContent('OneTwoThree+2 more')
    expect(draft).toHaveTextContent('Draft')
    expect(draft).toHaveTextContent('Oct 1, 2026')

    const live = screen.getByRole('row', { name: /Live/ })
    expect(live).toHaveTextContent('Published')
    expect(within(live).getAllByText('None')).toHaveLength(2)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Blog (2)')
  })

  it('opens a post and returns to the same filters', async () => {
    const { user, currentUrl } = await open('/blog?status=draft&tag=pos')
    await user.click(screen.getByRole('link', { name: 'Choosing a POS' }))
    expect(currentUrl()).toBe('/blog/post-1?status=draft&tag=pos')
    await user.click(await screen.findByRole('link', { name: 'Back to blog' }))
    await waitFor(() => expect(currentUrl()).toBe('/blog?status=draft&tag=pos'))
  })

  it('starts a new post and keeps the filters for the way back', async () => {
    const { user, currentUrl } = await open('/blog?status=draft')
    await user.click(screen.getByRole('link', { name: 'New post' }))
    await waitFor(() => expect(currentUrl()).toBe('/blog/new?status=draft'))
    expect(await screen.findByRole('textbox', { name: 'Title' })).toHaveValue('')
  })

  it('pages through the list and keeps the filters', async () => {
    api.on('GET /blog/posts', postPage(undefined, { total: 45, page: 2, lastPage: 3 }))
    const { user, currentUrl } = await open('/blog?status=draft&page=2')
    expect(screen.getByText('Showing 21 to 40 of 45.')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Next' }))
    expect(currentUrl()).toBe('/blog?status=draft&page=3')
    await user.click(screen.getByRole('link', { name: 'Previous' }))
    expect(currentUrl()).toBe('/blog?status=draft')
  })

  it('goes to the last page when the URL is past it', async () => {
    api.on('GET /blog/posts', postPage(undefined, { total: 21, page: 2, lastPage: 2 }))
    const { currentUrl } = renderApp('/blog?status=draft&page=9')
    await screen.findByRole('table', { name: 'Posts' })
    expect(currentUrl()).toBe('/blog?status=draft&page=2')
  })
})

describe('without posts', () => {
  it('invites a first one', async () => {
    api.on('GET /blog/posts', postPage([]))
    renderApp('/blog')
    expect(await screen.findByRole('heading', { name: 'No posts yet' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'New post' })).toHaveLength(2)
  })

  it('offers every post when a filter hides them', async () => {
    api.on('GET /blog/posts', postPage([]))
    const { user, currentUrl } = renderApp('/blog?search=nothing')
    expect(await screen.findByRole('heading', { name: 'No posts match' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'see every post' }))
    expect(currentUrl()).toBe('/blog')
  })

  it('says why the list did not load, and tries again', async () => {
    api.on('GET /blog/posts', () => json({ message: 'The database is resting' }, 400))
    const { user } = renderApp('/blog')
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is resting')

    api.on('GET /blog/posts', postPage())
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('table', { name: 'Posts' })).toBeInTheDocument()
  })
})
