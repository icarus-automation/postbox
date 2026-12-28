import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { json, mockApi } from '@/test/api-mock'
import { ADMITTED, admittedAs, FIELDS, leadPage, ONBOARDING, SIGNED_OUT } from '@/test/fixtures'
import { renderApp } from '@/test/render-app'
import type { Admission } from './admission'

function openAs(admission: Admission, url: string) {
  const api = mockApi({
    'GET /workspaces/admission': admission,
    'GET /leads': leadPage(),
    'GET /leads/fields': FIELDS,
    'GET /integration-key': { key: 'pk_live' },
    'GET /api-keys': [],
  })
  return { api, ...renderApp(url) }
}

describe('route guards', () => {
  it.each([
    // Signed out: only the sign-in screens open, and a page they asked for is remembered.
    [SIGNED_OUT, '/leads/lead-1', '/login?returnUrl=%2Fleads%2Flead-1'],
    [SIGNED_OUT, '/leads?status=new&page=2', '/login?returnUrl=%2Fleads%3Fstatus%3Dnew%26page%3D2'],
    [SIGNED_OUT, '/', '/login?returnUrl=%2Fleads'],
    [SIGNED_OUT, '/no/such/page', '/login?returnUrl=%2Fleads'],
    [SIGNED_OUT, '/developers', '/login?returnUrl=%2Fdevelopers'],
    [SIGNED_OUT, '/create-organization', '/login'],
    [SIGNED_OUT, '/login', '/login'],
    [SIGNED_OUT, '/sign-up', '/sign-up'],
    // Onboarding: only the create screen opens.
    [ONBOARDING, '/leads', '/create-organization'],
    [ONBOARDING, '/settings/api-keys', '/create-organization'],
    [ONBOARDING, '/login', '/create-organization'],
    [ONBOARDING, '/sign-up', '/create-organization'],
    [ONBOARDING, '/create-organization', '/create-organization'],
    // Admitted: everything but the screens that come before.
    [ADMITTED, '/leads', '/leads'],
    [ADMITTED, '/', '/leads'],
    [ADMITTED, '/no/such/page', '/leads'],
    [ADMITTED, '/login?returnUrl=%2Fsettings', '/leads'],
    [ADMITTED, '/sign-up', '/leads'],
    [ADMITTED, '/create-organization', '/leads'],
  ])('sends %o from %s to %s', async (admission, from, to) => {
    const { currentUrl, router } = openAs(admission, from)

    await waitFor(() => expect(router.state.status).toBe('idle'))
    await waitFor(() => expect(currentUrl()).toBe(to))
  })

  describe.each(['/developers', '/settings/integration-key', '/settings/api-keys'])('%s', (url) => {
    it.each(['owner', 'admin'] as const)('opens for an %s', async (role) => {
      const { currentUrl } = openAs(admittedAs(role), url)

      await screen.findByRole('heading', { level: 1 })
      expect(currentUrl()).toBe(url)
    })

    it('sends a member to Leads and never asks for a key', async () => {
      const { api, currentUrl } = openAs(admittedAs('member'), url)

      await screen.findByRole('heading', { level: 1, name: /^Leads/ })
      expect(currentUrl()).toBe('/leads')
      expect(api.to('GET /integration-key')).toHaveLength(0)
      expect(api.to('GET /api-keys')).toHaveLength(0)
    })
  })

  it('reads admission once, with the session cookie', async () => {
    const { api, router } = openAs(ADMITTED, '/leads')
    await screen.findByRole('heading', { level: 1, name: /^Leads/ })

    await router.navigate({ to: '/settings' })
    await screen.findByRole('heading', { level: 1, name: 'Settings' })

    const reads = api.to('GET /workspaces/admission')
    expect(reads).toHaveLength(1)
    expect(reads[0]?.credentials).toBe('include')
  })

  it('treats a failed read as signed out, and asks again on the next page', async () => {
    const api = mockApi({
      'GET /workspaces/admission': () => json({ message: 'Down' }, 500),
      'GET /leads': leadPage(),
      'GET /leads/fields': FIELDS,
    })
    const { currentUrl, router } = renderApp('/sign-up')

    await screen.findByRole('heading', { name: 'Create account' })
    expect(currentUrl()).toBe('/sign-up')

    api.on('GET /workspaces/admission', ADMITTED)
    await router.navigate({ to: '/login' })
    await waitFor(() => expect(currentUrl()).toBe('/leads'))
  })
})
