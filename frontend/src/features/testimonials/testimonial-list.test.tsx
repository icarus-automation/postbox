import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { deferred, json, mockApi } from '@/test/api-mock'
import { ADMITTED, testimonial, testimonialPage } from '@/test/fixtures'
import { renderApp } from '@/test/render-app'
import { dragDown, stackRows } from '@/test/drag'
import type { Testimonial } from './testimonials'

const LIST = 'GET /testimonials'
const SETTINGS = 'GET /testimonials/settings'
const ONE = '/testimonials/testimonial-1'
const LIVE = testimonial({ status: 'published', publishedAt: '2026-12-01T09:30:00.000Z' })
const ARCHIVED = testimonial({ status: 'archived' })

let api: ReturnType<typeof mockApi>

beforeEach(() => {
  api = mockApi({
    'GET /workspaces/admission': ADMITTED,
    [SETTINGS]: { order: 'newest' },
    [LIST]: testimonialPage(),
  })
})

type App = ReturnType<typeof renderApp>

const lastList = () => Object.fromEntries(api.to(LIST).at(-1)?.search ?? [])
const newButton = () => screen.getByRole('button', { name: 'New testimonial' })
const menu = () => screen.getByRole('button', { name: 'Actions for Samantha Hayes' })
const quoteBox = () => screen.getByRole('textbox', { name: 'Quote' })
const publishedSwitch = () => screen.getByRole('switch', { name: 'Published' })

async function open(url = '/testimonials'): Promise<App> {
  const app = renderApp(url)
  await screen.findByRole('table', { name: 'Testimonials' })
  return app
}

function shows(...rows: Testimonial[]) {
  api.on(LIST, testimonialPage(rows))
}

/** Answers a change, and has the list read `after` from then on. */
function answers(route: string, ...after: Testimonial[]) {
  api.on(route, () => {
    shows(...after)
    return route.startsWith('DELETE') ? new Response(null, { status: 204 }) : json(after[0] ?? {})
  })
}

/** Pastes, because typing key by key is slow enough to time out on a busy machine. */
async function fill({ user }: App, field: string, text: string) {
  await user.click(await screen.findByRole('textbox', { name: field }))
  await user.paste(text)
}

async function pick({ user }: App, item: string) {
  await user.click(menu())
  await user.click(await screen.findByRole('menuitem', { name: item }))
}

describe('the list', () => {
  it.each([
    ['/testimonials', {}],
    ['/testimonials?status=published', { status: 'published' }],
    ['/testimonials?status=draft&page=x', { status: 'draft' }],
    ['/testimonials?status=archived', { status: 'archived' }],
    ['/testimonials?status=live', {}],
    ['/testimonials?search=%20hayes%20', { search: 'hayes' }],
  ])('reads %s', async (url, filter) => {
    await open(url)
    expect(lastList()).toEqual({ limit: '20', page: '1', ...filter })
  })

  it('has All, Published and Drafts, and the archive apart from them', async () => {
    const { user, currentUrl } = await open('/testimonials?search=hayes')
    const tabs = within(screen.getByRole('navigation', { name: 'Filter testimonials by status' }))
    expect(tabs.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'All',
      'Published',
      'Drafts',
    ])

    await user.click(tabs.getByRole('link', { name: 'Drafts' }))
    expect(currentUrl()).toBe('/testimonials?search=hayes&status=draft')
    await user.click(screen.getByRole('link', { name: 'Archived' }))
    expect(currentUrl()).toBe('/testimonials?search=hayes&status=archived')
    expect(screen.getByRole('link', { name: 'Archived' })).toHaveAttribute('aria-current', 'page')
  })

  it('searches quotes and names on Enter', async () => {
    const { user, currentUrl } = await open('/testimonials?status=draft')
    await user.type(
      screen.getByRole('searchbox', { name: 'Search quotes and names' }),
      ' home {Enter}',
    )
    await waitFor(() => expect(currentUrl()).toBe('/testimonials?status=draft&search=home'))
    await waitFor(() => expect(lastList()).toMatchObject({ search: 'home', status: 'draft' }))
  })

  it('shows who said it and where it stands', async () => {
    shows(LIVE)
    await open()
    const row = screen.getByRole('row', { name: /It feels less like a unit/ })
    expect(row).toHaveTextContent('Samantha HayesOne-bedroom resident')
    expect(row).toHaveTextContent('Published')
    expect(row).toHaveTextContent('Dec 1, 2026')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Testimonials (1)')
  })

  it.each([
    ['/testimonials', 'No testimonials yet'],
    ['/testimonials?status=archived', 'No archived testimonials'],
    ['/testimonials?search=nothing', 'No testimonials match'],
  ])('says why %s is empty', async (url, title) => {
    shows()
    renderApp(url)
    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument()
  })

  it('says why it did not load, and tries again', async () => {
    api.on(LIST, () => json({ message: 'The database is resting' }, 400))
    const { user } = renderApp('/testimonials')
    expect(await screen.findByRole('alert')).toHaveTextContent('The database is resting')
    shows(testimonial())
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('table', { name: 'Testimonials' })).toBeInTheDocument()
  })
})

describe('the order', () => {
  const ANA = testimonial({ id: 'ana', name: 'Ana' })
  const BEN = testimonial({ id: 'ben', name: 'Ben' })
  const CAI = testimonial({ id: 'cai', name: 'Cai' })

  const orderSelect = () => screen.getByRole('combobox', { name: 'Order on your website' })
  const handles = () =>
    screen
      .queryAllByRole('button', { name: /^Drag / })
      .map((handle) => handle.getAttribute('aria-label'))

  it('is newest first until someone picks manual, which adds handles', async () => {
    shows(ANA, BEN)
    api.on('PUT /testimonials/settings', () => {
      api.on(SETTINGS, { order: 'manual' })
      return json({ order: 'manual' })
    })
    const { user } = await open()
    expect(orderSelect()).toHaveTextContent('Newest first')
    expect(handles()).toEqual([])

    await user.click(orderSelect())
    await user.click(await screen.findByRole('option', { name: 'Manual order' }))
    await waitFor(() => expect(handles()).toEqual(['Drag Ana', 'Drag Ben']))
    expect(api.to('PUT /testimonials/settings')[0]?.body).toEqual({ order: 'manual' })
    // The whole list, because one page could not be dragged past its end.
    expect(lastList()).toEqual({ limit: '500', page: '1' })
  })

  it('goes back to what it was when the change is refused', async () => {
    api.on('PUT /testimonials/settings', () => json({ message: 'The database is resting' }, 500))
    const { user } = await open()
    await user.click(orderSelect())
    await user.click(await screen.findByRole('option', { name: 'Manual order' }))
    expect(await screen.findByText('The database is resting')).toBeInTheDocument()
    expect(orderSelect()).toHaveTextContent('Newest first')
    expect(handles()).toEqual([])
  })

  it('saves the whole order in one request after a drag', async () => {
    stackRows()
    api.on(SETTINGS, { order: 'manual' })
    shows(ANA, BEN, CAI)
    api.on('PUT /testimonials/order', () => {
      shows(BEN, ANA, CAI)
      return new Response(null, { status: 204 })
    })
    const app = await open()
    await dragDown(app.user, 'Ana', 2)

    await waitFor(() => expect(handles()).toEqual(['Drag Ben', 'Drag Ana', 'Drag Cai']))
    expect(api.to('PUT /testimonials/order').map(({ body }) => body)).toEqual([
      { ids: ['ben', 'ana', 'cai'] },
    ])
  })

  it('puts the row back when the order was not saved', async () => {
    stackRows()
    api.on(SETTINGS, { order: 'manual' })
    shows(ANA, BEN)
    api.on('PUT /testimonials/order', () => json({ message: 'The database is resting' }, 500))
    const app = await open()
    await dragDown(app.user, 'Ana', 2)
    expect(await screen.findByText('The database is resting')).toBeInTheDocument()
    await waitFor(() => expect(handles()).toEqual(['Drag Ana', 'Drag Ben']))
  })

  it('has no handles in the archive, which the website never shows', async () => {
    api.on(SETTINGS, { order: 'manual' })
    shows(ARCHIVED)
    await open('/testimonials?status=archived')
    expect(handles()).toEqual([])
  })
})

describe('the row menu', () => {
  it.each([
    ['a draft', testimonial(), ['Edit', 'Publish', 'Archive', 'Delete']],
    ['a published one', LIVE, ['Edit', 'Unpublish', 'Archive', 'Delete']],
    ['an archived one', ARCHIVED, ['Edit', 'Restore', 'Delete']],
  ])('offers %s what it can do', async (_, row, items) => {
    shows(row)
    const { user } = await open()
    await user.click(menu())
    const offered = await screen.findAllByRole('menuitem')
    expect(offered.map((item) => item.textContent)).toEqual(items)
  })

  it.each([
    ['Publish', 'publish', testimonial(), LIVE, 'Testimonial published'],
    ['Unpublish', 'unpublish', LIVE, testimonial(), 'Testimonial unpublished'],
  ])('%s moves it in place', async (item, move, before, after, toast) => {
    shows(before)
    answers(`POST ${ONE}/${move}`, after)
    const app = await open()
    await pick(app, item)

    expect(await screen.findByText(toast)).toBeInTheDocument()
    const badge = after.status === 'published' ? 'Published' : 'Draft'
    const table = within(screen.getByRole('table', { name: 'Testimonials' }))
    expect(await table.findByText(badge)).toBeInTheDocument()
    await waitFor(() => expect(menu()).toHaveFocus())
  })

  it.each([
    ['Archive', 'archive', '/testimonials', testimonial(), 'Testimonial archived'],
    ['Restore', 'restore', '/testimonials?status=archived', ARCHIVED, 'Testimonial restored as a draft'],
  ])('%s takes it off this list', async (item, move, url, before, toast) => {
    shows(before)
    answers(`POST ${ONE}/${move}`)
    const app = await open(url)
    await pick(app, item)

    expect(await screen.findByText(toast)).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Samantha Hayes')).not.toBeInTheDocument())
    // The row had the focus, and it is gone.
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'New testimonial' })[0]).toHaveFocus())
  })

  it('says beside the row why a move failed', async () => {
    api.on(`POST ${ONE}/publish`, () => json({ message: 'The database is resting' }, 500))
    const app = await open()
    await pick(app, 'Publish')
    const row = screen.getByRole('row', { name: /It feels less like a unit/ })
    expect(await within(row).findByRole('alert')).toHaveTextContent('The database is resting')
    expect(row).toHaveTextContent('Draft')
  })
})

describe('deleting', () => {
  it('asks first, then deletes it and reads the list again', async () => {
    shows(LIVE)
    answers(`DELETE ${ONE}`)
    const app = await open()
    await pick(app, 'Delete')
    const dialog = await screen.findByRole('dialog', {
      name: 'Delete the testimonial from Samantha Hayes?',
    })
    expect(dialog).toHaveTextContent('It comes off your website. This cannot be undone.')
    expect(api.to(`DELETE ${ONE}`)).toHaveLength(0)

    await app.user.click(within(dialog).getByRole('button', { name: 'Delete testimonial' }))
    expect(await screen.findByRole('heading', { name: 'No testimonials yet' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('deletes nothing when the person cancels, and says why when it could not', async () => {
    api.on(`DELETE ${ONE}`, () => json({ message: 'The database is resting' }, 500))
    const app = await open()
    await pick(app, 'Delete')
    const dialog = await screen.findByRole('dialog')
    await app.user.click(within(dialog).getByRole('button', { name: 'Delete testimonial' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('The database is resting')

    await app.user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(api.to(`DELETE ${ONE}`)).toHaveLength(1)
    await waitFor(() => expect(menu()).toHaveFocus())
  })
})

describe('the dialog', () => {
  it('adds a draft, trims the words and leaves blank fields out', async () => {
    answers('POST /testimonials', testimonial({ name: 'Ana Cruz' }))
    const app = await open()
    const { user } = app
    await user.click(newButton())
    const dialog = await screen.findByRole('dialog', { name: 'New testimonial' })
    expect(publishedSwitch()).not.toBeChecked()
    expect(publishedSwitch()).toHaveAccessibleDescription(/^It stays a draft/)

    await fill(app, 'Quote', ' Quiet at night. ')
    expect(dialog).toHaveTextContent('15/500')
    await fill(app, 'Name', 'Ana Cruz')
    await user.click(screen.getByRole('button', { name: 'Add testimonial' }))

    expect(await screen.findByText('Testimonial saved as a draft')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(api.to('POST /testimonials')[0]?.body).toEqual({
      quote: 'Quiet at night.',
      name: 'Ana Cruz',
      affiliation: null,
      sourceUrl: null,
    })
    expect(screen.getByText('Ana Cruz')).toBeInTheDocument()
    await waitFor(() => expect(newButton()).toHaveFocus())
  })

  it('publishes on create, with a source link typed without its https', async () => {
    answers('POST /testimonials', LIVE)
    const app = await open()
    const { user } = app
    await user.click(newButton())
    await fill(app, 'Quote', 'Good.')
    await fill(app, 'Name', 'Ana')
    await fill(app, 'Source link', 'trustpilot.com/reviews/1')
    await user.click(publishedSwitch())
    await user.click(screen.getByRole('button', { name: 'Add testimonial' }))

    expect(await screen.findByText('Testimonial published')).toBeInTheDocument()
    expect(api.to('POST /testimonials')[0]?.body).toMatchObject({
      sourceUrl: 'https://trustpilot.com/reviews/1',
      isPublished: true,
    })
  })

  it('sends nothing until the fields are right', async () => {
    const app = await open()
    const { user } = app
    await user.click(newButton())
    await user.click(await screen.findByRole('button', { name: 'Add testimonial' }))
    expect(await screen.findByText('Enter the quote.')).toBeInTheDocument()
    expect(screen.getByText('Enter a name.')).toBeInTheDocument()

    await fill(app, 'Quote', 'x'.repeat(501))
    expect(screen.getByRole('dialog')).toHaveTextContent('501/500')
    expect(await screen.findByText('Use 500 characters or fewer.')).toBeInTheDocument()

    await fill(app, 'Source link', 'trustpilot')
    await user.click(screen.getByRole('button', { name: 'Add testimonial' }))
    expect(await screen.findByText(/^Enter a web address/)).toBeInTheDocument()
    expect(api.to('POST /testimonials')).toHaveLength(0)
  })

  it('opens from the quote, and leaves the state out when the switch did not move', async () => {
    shows(LIVE)
    answers(`PUT ${ONE}`, { ...LIVE, affiliation: null })
    const { user } = await open()
    const quote = screen.getByRole('button', { name: LIVE.quote })
    await user.click(quote)
    await screen.findByRole('dialog', { name: 'Edit testimonial' })
    expect(quoteBox()).toHaveValue(LIVE.quote)
    expect(publishedSwitch()).toBeChecked()

    await user.clear(screen.getByRole('textbox', { name: 'Role, company or publication' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Testimonial saved')).toBeInTheDocument()
    expect(api.to(`PUT ${ONE}`)[0]?.body).toEqual({
      quote: LIVE.quote,
      name: 'Samantha Hayes',
      affiliation: null,
      sourceUrl: null,
    })
    await waitFor(() => expect(quote).toHaveFocus())
  })

  it('unpublishes with the edit, in one request', async () => {
    shows(LIVE)
    answers(`PUT ${ONE}`, testimonial())
    const app = await open()
    await pick(app, 'Edit')
    await screen.findByRole('dialog', { name: 'Edit testimonial' })
    await app.user.click(publishedSwitch())
    expect(publishedSwitch()).toHaveAccessibleDescription(/^It goes back to a draft/)
    await app.user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Testimonial unpublished')).toBeInTheDocument()
    expect(api.to(`PUT ${ONE}`)[0]?.body).toMatchObject({ isPublished: false })
    await waitFor(() => expect(menu()).toHaveFocus())
  })

  it('edits an archived one without offering to publish it', async () => {
    shows(ARCHIVED)
    const app = await open('/testimonials?status=archived')
    await pick(app, 'Edit')
    const dialog = await screen.findByRole('dialog', { name: 'Edit testimonial' })
    expect(dialog).toHaveTextContent('Restore it before you publish it again.')
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
  })

  it('keeps the words when the API refuses them', async () => {
    const reply = deferred<Response>()
    api.on('POST /testimonials', () => reply.promise)
    const app = await open()
    const { user } = app
    await user.click(newButton())
    await fill(app, 'Quote', 'Good.')
    await fill(app, 'Name', 'Ana')
    await user.click(screen.getByRole('button', { name: 'Add testimonial' }))
    reply.resolve(json({ message: ['sourceUrl must be a URL address'] }, 400))
    expect(await screen.findByText(/^Enter a web address/)).toBeInTheDocument()

    api.on('POST /testimonials', () => json({ message: 'The database is resting' }, 500))
    await user.click(screen.getByRole('button', { name: 'Add testimonial' }))
    expect(await screen.findByText('The database is resting')).toBeInTheDocument()
    expect(quoteBox()).toHaveValue('Good.')
  })
})
