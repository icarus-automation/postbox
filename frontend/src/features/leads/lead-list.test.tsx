import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { deferred, json, mockApi } from '@/test/api-mock'
import { ADMITTED, FIELDS, LEAD, leadPage, leadWith } from '@/test/fixtures'
import { renderApp } from '@/test/render-app'
import { LEAD_COLUMNS_KEY } from './lead-columns'

let api: ReturnType<typeof mockApi>

beforeEach(() => {
  api = mockApi({
    'GET /workspaces/admission': ADMITTED,
    'GET /leads': leadPage(),
    'GET /leads/fields': FIELDS,
    'GET /leads/lead-1': LEAD,
  })
})

const channelNav = () => screen.getByRole('navigation', { name: 'Filter leads by channel' })
const statusNav = () => screen.getByRole('navigation', { name: 'Filter leads by status' })
const current = (nav: HTMLElement) =>
  within(nav)
    .getAllByRole('link')
    .filter((link) => link.getAttribute('aria-current') === 'page')
    .map((link) => link.textContent)
const headers = () => screen.getAllByRole('columnheader').map((header) => header.textContent)
const lastRequest = () => Object.fromEntries(api.to('GET /leads').at(-1)?.search ?? [])

async function open(url = '/leads') {
  const app = renderApp(url)
  await screen.findByRole('table', { name: 'Leads' })
  return app
}

describe('what the URL asks for', () => {
  it.each([
    ['/leads', { channel: 'form', archived: 'false', page: '1' }],
    ['/leads?view=all', { archived: 'false', page: '1' }],
    ['/leads?view=prospects', { channel: 'agent', archived: 'false', page: '1' }],
    ['/leads?view=nonsense', { channel: 'form', archived: 'false', page: '1' }],
    [
      '/leads?status=contacted',
      { status: 'contacted', channel: 'form', archived: 'false', page: '1' },
    ],
    // The status field does not offer it, so it is no filter.
    ['/leads?status=nonsense', { channel: 'form', archived: 'false', page: '1' }],
    ['/leads?archived=true', { channel: 'form', archived: 'true', page: '1' }],
    ['/leads?archived=yes', { channel: 'form', archived: 'false', page: '1' }],
    // The archive shows no status filter, so one in the URL must not hide leads in it.
    ['/leads?archived=true&status=new', { channel: 'form', archived: 'true', page: '1' }],
    ['/leads?page=0', { channel: 'form', archived: 'false', page: '1' }],
    ['/leads?page=x', { channel: 'form', archived: 'false', page: '1' }],
  ])('%s asks the API for %o', async (url, params) => {
    await open(url)
    expect(api.to('GET /leads')).toHaveLength(1)
    expect(lastRequest()).toEqual({ limit: '20', ...params })
  })

  it('waits for the fields before it filters by a status', async () => {
    const fields = deferred<Response>()
    api.on('GET /leads/fields', () => fields.promise)
    renderApp('/leads?status=new')

    await waitFor(() => expect(api.to('GET /leads/fields')).toHaveLength(1))
    expect(api.to('GET /leads')).toHaveLength(0)
    fields.resolve(json(FIELDS))
    await screen.findByRole('table', { name: 'Leads' })
    expect(lastRequest()).toMatchObject({ status: 'new' })
  })
})

describe('the filters', () => {
  it('mark Inbound and every status when the URL says nothing', async () => {
    await open()
    expect(current(channelNav())).toEqual(['Inbound'])
    expect(current(statusNav())).toEqual(['All'])
  })

  it('mark one status, and the archive on its own', async () => {
    const { router } = await open('/leads?view=all&status=contacted&page=2')
    expect(current(channelNav())).toEqual(['All'])
    expect(current(statusNav())).toEqual(['Contacted'])

    await router.navigate({ to: '/leads', search: { archived: true } })
    await waitFor(() => expect(current(statusNav())).toEqual(['Archived']))
  })

  it('switch the channel, keep the status and go back to page 1', async () => {
    api.on('GET /leads', leadPage([LEAD], { total: 45, page: 2, lastPage: 3 }))
    const { user, currentUrl } = await open('/leads?status=new&page=2')

    await user.click(within(channelNav()).getByRole('link', { name: 'Prospects' }))
    expect(currentUrl()).toBe('/leads?status=new&view=prospects')
    await user.click(within(channelNav()).getByRole('link', { name: 'Inbound' }))
    expect(currentUrl()).toBe('/leads?status=new')
  })

  it('switch between a status and the archive, and keep the channel', async () => {
    const { user, currentUrl } = await open('/leads?view=all&status=new')

    await user.click(within(statusNav()).getByRole('link', { name: 'Archived' }))
    expect(currentUrl()).toBe('/leads?view=all&archived=true')
    await user.click(within(statusNav()).getByRole('link', { name: 'Qualified' }))
    expect(currentUrl()).toBe('/leads?view=all&status=qualified')
    await user.click(within(statusNav()).getByRole('link', { name: 'All' }))
    expect(currentUrl()).toBe('/leads?view=all')
  })
})

describe('the table', () => {
  it('opens with five short columns and names each lead', async () => {
    await open()
    expect(headers()).toEqual(['Contact', 'Product', 'Status', 'Received', 'Email'])

    const row = screen.getByRole('row', { name: /Dana Reyes/ })
    expect(within(row).getByRole('link', { name: 'Dana Reyes' })).toBeInTheDocument()
    expect(row).toHaveTextContent('Channel: Agent')
    expect(row).toHaveTextContent('Sep 13, 16:40')
    expect(row).toHaveTextContent('New')
  })

  it('opens a lead with the filters, so Back returns to the same list', async () => {
    api.on('GET /leads', leadPage([LEAD], { total: 45, page: 2, lastPage: 3 }))
    const { user, currentUrl } = await open('/leads?status=new&page=2')

    await user.click(screen.getByRole('link', { name: 'Dana Reyes' }))
    expect(currentUrl()).toBe('/leads/lead-1?status=new&page=2')
    await user.click(await screen.findByRole('link', { name: 'Back to leads' }))
    expect(currentUrl()).toBe('/leads?status=new&page=2')
  })

  it('names a lead that has no name, and flags one that is now inbound', async () => {
    api.on('GET /leads', leadPage([leadWith({ candidate: null }, { nowInbound: true })]))
    await open()
    expect(screen.getByRole('link', { name: 'Untitled lead' })).toBeInTheDocument()
    expect(screen.getByText('Now inbound')).toBeInTheDocument()
  })
})

describe('the column picker', () => {
  it('adds and drops columns, and remembers them in this browser', async () => {
    const { user } = await open()
    await user.click(screen.getByRole('button', { name: 'Columns' }))
    await user.click(screen.getByRole('checkbox', { name: 'Source' }))
    await user.click(screen.getByRole('checkbox', { name: 'Product' }))

    // The popover hides the table from the accessibility tree while it is open.
    await user.keyboard('{Escape}')
    await waitFor(() =>
      expect(headers()).toEqual(['Contact', 'Source', 'Status', 'Received', 'Email']),
    )
    expect(JSON.parse(localStorage.getItem(LEAD_COLUMNS_KEY) ?? 'null')).toEqual([
      'status',
      'receivedAt',
      'email',
      'source',
    ])
    const link = screen.getByRole('link', { name: /Source for Dana Reyes/ })
    expect(link).toHaveTextContent('facebook.com')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('goes back to the default set', async () => {
    localStorage.setItem(LEAD_COLUMNS_KEY, JSON.stringify(['email']))
    const { user } = await open()
    expect(headers()).toEqual(['Contact', 'Email'])

    await user.click(screen.getByRole('button', { name: 'Columns' }))
    await user.click(screen.getByRole('button', { name: 'Reset columns' }))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(headers()).toHaveLength(5))
    expect(localStorage.getItem(LEAD_COLUMNS_KEY)).toBeNull()
  })

  it.each(['not json', '{"a":1}', '[1,2]'])('ignores %s in storage', async (stored) => {
    localStorage.setItem(LEAD_COLUMNS_KEY, stored)
    await open()
    expect(headers()).toHaveLength(5)
  })

  it('keeps a column that Inbound cannot show for the views that can', async () => {
    localStorage.setItem(LEAD_COLUMNS_KEY, JSON.stringify(['whyLead', 'email']))
    const { user } = await open('/leads')
    expect(headers()).toEqual(['Contact', 'Email'])

    await user.click(screen.getByRole('button', { name: 'Columns' }))
    expect(screen.queryByRole('checkbox', { name: 'Why this is a lead' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('checkbox', { name: 'Phone' }))
    await user.keyboard('{Escape}')
    await user.click(await screen.findByRole('link', { name: 'Prospects' }))

    await waitFor(() =>
      expect(headers()).toEqual(['Contact', 'Why this is a lead', 'Email', 'Phone']),
    )
  })
})

describe('pages', () => {
  it('says which leads are on screen and links to the pages around them', async () => {
    api.on('GET /leads', leadPage([LEAD], { total: 45, page: 2, lastPage: 3 }))
    const { user, currentUrl } = await open('/leads?page=2')

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Leads (45)')
    expect(screen.getByText('Showing 21 to 40 of 45.')).toBeInTheDocument()
    const pagination = screen.getByRole('navigation', { name: 'Pagination' })
    expect(pagination).toHaveTextContent('Page 2 of 3')
    expect(within(pagination).getByRole('link', { name: 'Next' })).toHaveAttribute(
      'href',
      '/leads?page=3',
    )
    await user.click(within(pagination).getByRole('link', { name: 'Previous' }))
    expect(currentUrl()).toBe('/leads')
  })

  it('goes to the last page when the one in the URL is past it', async () => {
    api.on('GET /leads', ({ search }: { search: URLSearchParams }) =>
      json(
        search.get('page') === '3'
          ? leadPage([LEAD], { total: 45, page: 3, lastPage: 3 })
          : leadPage([], { total: 45, page: 9, lastPage: 3 }),
      ),
    )
    const { currentUrl } = await open('/leads?view=all&page=9')
    expect(currentUrl()).toBe('/leads?view=all&page=3')
    expect(screen.queryByText('No leads yet')).not.toBeInTheDocument()
  })
})

describe('when there is nothing to list', () => {
  it.each([
    ['/leads', 'No inbound leads yet'],
    ['/leads?view=prospects', 'No prospects yet'],
    ['/leads?view=all', 'No leads yet'],
    ['/leads?archived=true', 'No archived leads'],
    ['/leads?status=contacted', "Set a lead's status to Contacted to see it here."],
  ])('%s says %s', async (url, text) => {
    api.on('GET /leads', leadPage([]))
    renderApp(url)
    expect(await screen.findByText(text)).toBeInTheDocument()
  })

  it('shows why the list did not load, and tries again', async () => {
    api.on('GET /leads', () => json({ message: 'Database is down' }, 500))
    const { user } = renderApp('/leads')
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Could not load leads')
    expect(alert).toHaveTextContent('Database is down')

    api.on('GET /leads', leadPage())
    await user.click(within(alert).getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('link', { name: 'Dana Reyes' })).toBeInTheDocument()
  })
})
