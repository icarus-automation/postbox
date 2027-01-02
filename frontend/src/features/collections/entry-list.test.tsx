import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { json, mockApi } from '@/test/api-mock'
import { dragDown, stackRows } from '@/test/drag'
import { ADMITTED, admittedAs, entry, entryPage, PHOTO, TEAM } from '@/test/fixtures'
import { renderApp } from '@/test/render-app'
import type { Collection } from './collections'
import type { Entry } from './entries'

const ENTRIES = '/collections/collection-1/entries'
const LIST = `GET ${ENTRIES}`
const ANA = entry('Ana')
const BEN = entry('Ben')
const LIVE = entry('Ana', { status: 'published', publishedAt: '2026-12-01T09:30:00.000Z' })
const ARCHIVED = entry('Ana', { status: 'archived' })

let api: ReturnType<typeof mockApi>

beforeEach(() => {
  api = mockApi({
    'GET /workspaces/admission': admittedAs('member'),
    'GET /collections': [TEAM],
    [LIST]: entryPage([ANA, BEN]),
  })
})

type App = ReturnType<typeof renderApp>

const lastList = () => Object.fromEntries(api.to(LIST).at(-1)?.search ?? [])
const textbox = (name: string) => screen.findByRole('textbox', { name })
const names = () =>
  screen.queryAllByRole('button', { name: /^Actions for / }).map((button) => button.ariaLabel)

async function open(url = '/collections/team'): Promise<App> {
  const app = renderApp(url)
  await screen.findByRole('table', { name: 'Team' })
  return app
}

function shows(...entries: Entry[]) {
  api.on(LIST, entryPage(entries))
}

function has(collection: Partial<Collection>) {
  api.on('GET /collections', [{ ...TEAM, ...collection }])
}

/** Answers a change, and has the list read `after` from then on. */
function answers(route: string, ...after: Entry[]) {
  api.on(route, () => {
    shows(...after)
    return route.startsWith('DELETE') ? new Response(null, { status: 204 }) : json(after[0] ?? {})
  })
}

/** Pastes, because typing key by key is slow enough to time out on a busy machine. */
async function fill({ user }: App, field: string, text: string) {
  await user.clear(await textbox(field))
  await user.click(await textbox(field))
  await user.paste(text)
}

async function pick({ user }: App, item: string, name = 'Ana') {
  await user.click(screen.getByRole('button', { name: `Actions for ${name}` }))
  await user.click(await screen.findByRole('menuitem', { name: item }))
}

async function openNew(app: App) {
  await app.user.click(screen.getByRole('button', { name: 'New entry' }))
  return screen.findByRole('dialog', { name: 'New entry' })
}

const add = ({ user }: App) => user.click(screen.getByRole('button', { name: 'Add entry' }))
const save = ({ user }: App) => user.click(screen.getByRole('button', { name: 'Save' }))

describe('the list', () => {
  it.each([
    ['/collections/team', {}],
    ['/collections/team?status=published', { status: 'published' }],
    ['/collections/team?status=draft&page=x', { status: 'draft' }],
    ['/collections/team?status=archived', { status: 'archived' }],
    ['/collections/team?search=%20ana%20', { search: 'ana' }],
  ])('reads %s', async (url, filter) => {
    await open(url)
    expect(lastList()).toEqual({ limit: '500', page: '1', ...filter })
  })

  it('has All, Published and Drafts, the archive apart from them, and a title search', async () => {
    const { user, currentUrl } = await open()
    const tabs = within(screen.getByRole('navigation', { name: 'Filter entries by status' }))
    expect(tabs.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'All',
      'Published',
      'Drafts',
    ])
    await user.click(screen.getByRole('link', { name: 'Archived' }))
    expect(currentUrl()).toBe('/collections/team?status=archived')

    await user.type(screen.getByRole('searchbox', { name: 'Search by Name' }), 'ana{Enter}')
    await waitFor(() => expect(currentUrl()).toBe('/collections/team?status=archived&search=ana'))
  })

  it('names an entry by its first text field, and one without a value Untitled', async () => {
    shows(ANA, entry('Ben', { values: { ...BEN.values, name: null } }))
    await open()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Team (2)')
    expect(names()).toEqual(['Actions for Ana', 'Actions for Untitled entry'])
  })

  it('pages through a newest first collection, which has nothing to drag or search by', async () => {
    has({ order: 'newest', fields: TEAM.fields.filter(({ type }) => type !== 'text') })
    await open()
    expect(lastList()).toEqual({ limit: '20', page: '1' })
    expect(screen.queryByRole('button', { name: /^Drag / })).not.toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
  })

  it.each([
    ['/collections/team', 'No entries yet'],
    ['/collections/team?status=archived', 'No archived entries'],
    ['/collections/team?search=nobody', 'No entries match'],
  ])('says why %s is empty', async (url, title) => {
    shows()
    renderApp(url)
    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument()
  })

  it('says when there is no such collection', async () => {
    renderApp('/collections/teams')
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Collection not found' }),
    ).toBeInTheDocument()
  })

  it.each([
    ['member', null],
    ['admin', '/settings/collections/team'],
  ] as const)('tells a %s what to do about a collection with no fields', async (role, href) => {
    api.on('GET /workspaces/admission', admittedAs(role))
    has({ fields: [], entryCount: 0 })
    shows()
    renderApp('/collections/team')
    expect(await screen.findByRole('heading', { name: 'No fields yet' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'New entry' })).not.toBeInTheDocument()
    const link = screen.queryByRole('link', { name: 'Add fields' })
    expect(link?.getAttribute('href') ?? null).toBe(href)
  })
})

describe('manual order', () => {
  it('saves the whole order in one request after a drag', async () => {
    stackRows()
    answers(`PUT ${ENTRIES}/order`, BEN, ANA)
    const { user } = await open()
    await dragDown(user, 'Ana', 2)

    await waitFor(() => expect(names()).toEqual(['Actions for Ben', 'Actions for Ana']))
    expect(api.to(`PUT ${ENTRIES}/order`).map(({ body }) => body)).toEqual([
      { ids: [BEN.id, ANA.id] },
    ])
  })

  it('has no handles in the archive, which the website never shows', async () => {
    shows(ARCHIVED)
    await open('/collections/team?status=archived')
    expect(screen.queryByRole('button', { name: /^Drag / })).not.toBeInTheDocument()
  })
})

describe('the row menu', () => {
  it.each([
    ['Publish', 'publish', '', ANA, 'Entry published'],
    ['Unpublish', 'unpublish', '', LIVE, 'Entry unpublished'],
    ['Archive', 'archive', '', ANA, 'Entry archived'],
    ['Restore', 'restore', '?status=archived', ARCHIVED, 'Entry restored as a draft'],
  ])('can %s', async (item, move, query, before, toast) => {
    shows(before)
    answers(`POST ${ENTRIES}/entry-ana/${move}`)
    const app = await open(`/collections/team${query}`)
    await pick(app, item)
    expect(await screen.findByText(toast)).toBeInTheDocument()
    expect(api.to(`POST ${ENTRIES}/entry-ana/${move}`)).toHaveLength(1)
  })

  it('asks before it deletes, and names the entry', async () => {
    shows(LIVE)
    answers(`DELETE ${ENTRIES}/entry-ana`)
    const app = await open()
    await pick(app, 'Delete')
    const dialog = await screen.findByRole('dialog', { name: 'Delete Ana?' })
    expect(dialog).toHaveTextContent('It comes off your website. This cannot be undone.')
    expect(api.to(`DELETE ${ENTRIES}/entry-ana`)).toHaveLength(0)
    await app.user.click(within(dialog).getByRole('button', { name: 'Delete entry' }))
    expect(await screen.findByRole('heading', { name: 'No entries yet' })).toBeInTheDocument()
  })
})

describe('the form', () => {
  it('has the right control for each field, and adds a draft', async () => {
    answers(`POST ${ENTRIES}`, entry('Cai'))
    const app = await open()
    const dialog = await openNew(app)
    expect(await textbox('Name')).toHaveAttribute('type', 'text')
    expect(await textbox('Email')).toHaveAttribute('type', 'email')
    expect(within(dialog).getByLabelText('Upload photo')).toHaveAttribute('type', 'file')
    expect(within(dialog).getByRole('switch', { name: 'Remote' })).not.toBeChecked()
    await app.user.click(within(dialog).getByRole('combobox', { name: 'Office' }))
    await app.user.click(await screen.findByRole('option', { name: 'Cebu' }))

    await fill(app, 'Name', 'Cai')
    await fill(app, 'Email', ' cai@example.com ')
    await add(app)

    expect(await screen.findByText('Entry saved as a draft')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(api.to(`POST ${ENTRIES}`)[0]?.body).toEqual({
      values: { name: 'Cai', email: 'cai@example.com', isRemote: false, office: 'Cebu' },
    })
    expect(names()).toEqual(['Actions for Cai'])
  })

  it('sends nothing until the values fit their fields', async () => {
    has({
      fields: TEAM.fields.map((field) =>
        field.key === 'photo' ? { ...field, isRequired: true } : field,
      ),
    })
    const app = await open()
    await openNew(app)
    await fill(app, 'Email', 'ana@')
    await add(app)
    expect(await screen.findByText('Name is required.')).toBeInTheDocument()
    expect(screen.getByText('Enter an email address, such as name@example.com.')).toBeInTheDocument()
    expect(screen.getByText('Photo is required.')).toBeInTheDocument()
    expect(api.to(`POST ${ENTRIES}`)).toHaveLength(0)
  })

  it('says at the field that another entry has the value', async () => {
    api.on(`POST ${ENTRIES}`, () =>
      json({ message: ['values.email is already used by another entry'] }, 409),
    )
    const app = await open()
    await openNew(app)
    await fill(app, 'Name', 'Ana')
    await fill(app, 'Email', 'ANA@example.com')
    await add(app)

    expect(
      await screen.findByText('Another entry already uses this value. Archived entries count too.'),
    ).toBeInTheDocument()
    expect(await textbox('Email')).toBeInvalid()
    await waitFor(async () => expect(await textbox('Email')).toHaveFocus())
    expect(await textbox('Name')).toHaveValue('Ana')
  })

  it('sends only what changed, and clears a value with null', async () => {
    answers(`PATCH ${ENTRIES}/entry-ana`, ANA)
    const app = await open()
    await pick(app, 'Edit')
    await screen.findByRole('dialog', { name: 'Edit Ana' })
    await app.user.clear(await textbox('Email'))
    await app.user.click(screen.getByRole('switch', { name: 'Remote' }))
    await save(app)
    expect(await screen.findByText('Entry saved')).toBeInTheDocument()
    expect(api.to(`PATCH ${ENTRIES}/entry-ana`)[0]?.body).toEqual({
      values: { email: null, isRemote: false },
    })
  })

  it('stores the "no" a switch shows for an entry that has no answer yet', async () => {
    shows(entry('Ana', { values: { ...ANA.values, isRemote: null } }))
    answers(`PATCH ${ENTRIES}/entry-ana`, ANA)
    const app = await open()
    await pick(app, 'Edit')
    await save(app)
    await screen.findByText('Entry saved')
    expect(api.to(`PATCH ${ENTRIES}/entry-ana`)[0]?.body).toEqual({ values: { isRemote: false } })
  })

  it('publishes with the save, and offers no switch for an archived one', async () => {
    answers(`PATCH ${ENTRIES}/entry-ana`, LIVE)
    const app = await open()
    await pick(app, 'Edit')
    await app.user.click(await screen.findByRole('switch', { name: 'Published' }))
    shows(ARCHIVED)
    await save(app)
    expect(await screen.findByText('Entry published')).toBeInTheDocument()
    expect(api.to(`PATCH ${ENTRIES}/entry-ana`)[0]?.body).toEqual({
      values: {},
      isPublished: true,
    })
  })
})

describe('an image', () => {
  const file = new File(['bytes'], 'front-desk_team.png', { type: 'image/png' })

  beforeEach(() => {
    api.on('POST /media/uploads', {
      uploadUrl: 'https://storage.test/put',
      storageKey: 'key-1',
      headers: {},
    })
    api.on('PUT https://storage.test/put', () => new Response(null, { status: 200 }))
  })

  it('takes its alt text from the filename, and is saved by id', async () => {
    api.on('POST /media/confirm', { ...PHOTO, alt: 'front desk team' })
    answers(`POST ${ENTRIES}`, ANA)
    const app = await open()
    await openNew(app)
    await fill(app, 'Name', 'Ana')
    await app.user.upload(screen.getByLabelText('Upload photo'), file)
    expect(await screen.findByRole('img', { name: 'front desk team' })).toBeInTheDocument()
    expect(api.to('POST /media/confirm')[0]?.body).toEqual({
      storageKey: 'key-1',
      alt: 'front desk team',
    })

    await add(app)
    await screen.findByText('Entry saved as a draft')
    expect(api.to(`POST ${ENTRIES}`)[0]?.body).toMatchObject({ values: { photo: 'media-1' } })
  })

  it('stores typed alt text before the entry, and waits for an upload', async () => {
    api.on('POST /media/confirm', PHOTO)
    answers(`POST ${ENTRIES}`, ANA)
    const app = await open()
    await openNew(app)
    await fill(app, 'Name', 'Ana')

    let finish: (response: Response) => void = () => undefined
    api.on('PUT https://storage.test/put', () => new Promise<Response>((done) => (finish = done)))
    await app.user.upload(screen.getByLabelText('Upload photo'), file)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add entry' })).toBeDisabled())
    await waitFor(() => expect(api.to('PUT https://storage.test/put')).toHaveLength(1))
    finish(new Response(null, { status: 200 }))

    await fill(app, 'Alt text', 'Ana at her desk')
    api.on('PUT https://storage.test/put', () => new Response(null, { status: 200 }))
    api.on('POST /media/confirm', { ...PHOTO, id: 'media-2', alt: 'Ana at her desk' })
    await add(app)
    await screen.findByText('Entry saved as a draft')
    expect(api.to('POST /media/confirm').at(-1)?.body).toMatchObject({ alt: 'Ana at her desk' })
    expect(api.to(`POST ${ENTRIES}`)[0]?.body).toMatchObject({ values: { photo: 'media-2' } })
  })
})

describe('the sidebar', () => {
  const sidebar = async () => {
    await screen.findByRole('button', { name: 'Sign out' })
    return within(screen.getAllByRole('navigation', { name: 'Main' }).at(-1) ?? document.body)
  }

  it('lists each collection under Collections, between Testimonials and Leads', async () => {
    api.on('GET /collections', [TEAM, { ...TEAM, id: 'c2', key: 'case-studies', name: 'Work' }])
    await open()
    const nav = await sidebar()
    const links = nav.getAllByRole('link').map((link) => link.getAttribute('href'))
    expect(links).toEqual([
      '/blog',
      '/testimonials',
      '/collections/team',
      '/collections/case-studies',
      '/leads',
      '/settings',
    ])
    expect(nav.getByRole('link', { name: 'Team' })).toHaveAttribute('aria-current', 'page')
    expect(nav.getByRole('link', { name: 'Work' })).not.toHaveAttribute('aria-current')
  })

  it('points an owner with none to Settings', async () => {
    api.on('GET /workspaces/admission', ADMITTED)
    api.on('GET /collections', [])
    renderApp('/settings')
    const nav = await sidebar()
    expect(await nav.findByText(/No collections yet/)).toBeInTheDocument()
    expect(nav.getByRole('link', { name: 'Add one in Settings' })).toHaveAttribute(
      'href',
      '/settings/collections',
    )
  })

  it('has no Collections for a member with none', async () => {
    api.on('GET /collections', [])
    renderApp('/settings')
    const nav = await sidebar()
    await waitFor(() => expect(api.to('GET /collections')).toHaveLength(1))
    expect(nav.queryByRole('button', { name: 'Collections' })).not.toBeInTheDocument()
  })
})
