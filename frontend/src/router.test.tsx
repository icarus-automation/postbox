import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { json, mockApi } from '@/test/api-mock'
import {
  ADMITTED,
  admittedAs,
  FIELDS,
  leadPage,
  leadWith,
  SIGNED_OUT,
  TEAM,
} from '@/test/fixtures'
import { renderApp } from '@/test/render-app'

function admittedApi(admission: unknown = ADMITTED) {
  return mockApi({
    'GET /workspaces/admission': admission,
    'GET /leads': leadPage(),
    'GET /leads/fields': FIELDS,
    'GET /integration-key': { key: 'pk_live' },
    'GET /api-keys': [],
    'GET /blog/categories': [],
    'GET /collections': [TEAM],
    'GET /blog/tags': [],
    'POST /auth/sign-out': {},
    'POST /auth/sign-in/email': {},
  })
}

describe('a session that ends', () => {
  it('goes to sign in once, and remembers the page', async () => {
    const api = admittedApi()
    // Both of the screen's requests come back refused.
    api.on('GET /leads', () => json({}, 401))
    api.on('GET /leads/fields', () => json({}, 401))
    const { currentUrl } = renderApp('/leads?view=all&page=2')

    await screen.findByRole('heading', { name: 'Sign in to Postbox' })
    expect(currentUrl()).toBe('/login?returnUrl=%2Fleads%3Fview%3Dall%26page%3D2')
    // The guard believes the refusal and does not ask who is here again.
    expect(api.to('GET /workspaces/admission')).toHaveLength(1)
  })

  it('does not show the last organization to the next person', async () => {
    const api = admittedApi()
    const { user } = renderApp('/leads')
    await screen.findByRole('link', { name: 'Dana Reyes' })

    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    const dialog = await screen.findByRole('dialog', { name: 'Sign out?' })
    await user.click(within(dialog).getByRole('button', { name: 'Sign out' }))
    await screen.findByRole('heading', { name: 'Sign in to Postbox' })

    let answer: (response: Response) => void = () => undefined
    api.on('GET /leads', () => new Promise<Response>((resolve) => (answer = resolve)))
    await user.type(screen.getByLabelText('Email'), 'other@local.test')
    await user.type(screen.getByLabelText('Password'), 'password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    await screen.findByRole('table', { name: 'Leads, loading' })
    expect(screen.queryByText('Dana Reyes')).not.toBeInTheDocument()
    answer(json(leadPage([leadWith({ candidate: 'Someone Else' })])))
    expect(await screen.findByRole('link', { name: 'Someone Else' })).toBeInTheDocument()
  })

  it('stays put when signing out fails, because the person is still signed in', async () => {
    const api = admittedApi()
    api.on('POST /auth/sign-out', () => json({}, 500))
    const { user, currentUrl } = renderApp('/leads')
    await user.click(await screen.findByRole('button', { name: 'Sign out' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Sign out' }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Could not sign out')
    expect(currentUrl()).toBe('/leads')
  })
})

describe('the app shell', () => {
  it.each([
    ['/leads', 'Leads | Postbox'],
    ['/blog', 'Blog | Postbox'],
    ['/blog/post-1', 'Post | Postbox'],
    ['/testimonials', 'Testimonials | Postbox'],
    ['/collections/team', 'Collection | Postbox'],
    ['/developers', 'Developers | Postbox'],
    ['/settings', 'Settings | Postbox'],
    ['/settings/organization', 'Organization | Postbox'],
    ['/settings/lead-fields', 'Lead fields | Postbox'],
    ['/settings/collections', 'Collections | Postbox'],
    ['/settings/collections/team', 'Collection settings | Postbox'],
    ['/settings/categories', 'Categories | Postbox'],
    ['/settings/tags', 'Tags | Postbox'],
    ['/settings/integration-key', 'Integration key | Postbox'],
    ['/settings/api-keys', 'Admin API keys | Postbox'],
  ])('titles %s as %s', async (url, title) => {
    admittedApi()
    renderApp(url)

    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
    await waitFor(() => expect(document.title).toBe(title))
  })

  it('titles the signed-out screens', async () => {
    admittedApi(SIGNED_OUT)
    renderApp('/login')
    await screen.findByRole('heading', { level: 1 })
    await waitFor(() => expect(document.title).toBe('Sign in | Postbox'))
  })

  it('links to Blog, Testimonials, Leads and Settings on phones, which have no sidebar', async () => {
    admittedApi()
    renderApp('/leads')
    // jsdom applies no CSS, so the phone links and the sidebar are both here. The phone's come
    // first, in the header, and there are only icons to see, so each has a label.
    const navs = await screen.findAllByRole('navigation', { name: 'Main' })
    const links = navs.map((nav) =>
      within(nav)
        .getAllByRole('link')
        .map((link) => [link.getAttribute('aria-label'), link.getAttribute('href')]),
    )
    expect(links[0]).toEqual([
      ['Blog', '/blog'],
      ['Testimonials', '/testimonials'],
      ['Leads', '/leads'],
      ['Settings', '/settings'],
    ])
  })

  it('calls a workspace with no name Postbox', async () => {
    admittedApi({ ...ADMITTED, workspace: { ...ADMITTED.workspace, name: '' } })
    renderApp('/leads')
    expect(await screen.findByRole('link', { name: 'Postbox' })).toHaveAttribute('href', '/leads')
  })

  it.each([
    ['owner', true],
    ['admin', true],
    ['member', false],
  ] as const)('shows an %s the Developers link: %s', async (role, shown) => {
    admittedApi(admittedAs(role))
    renderApp('/leads')
    await screen.findByRole('button', { name: 'Sign out' })
    expect(screen.queryAllByRole('link', { name: 'Developers' })).toHaveLength(shown ? 1 : 0)
  })
})
