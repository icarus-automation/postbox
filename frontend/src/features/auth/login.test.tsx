import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred, json, mockApi } from '@/test/api-mock'
import { ADMITTED, FIELDS, leadPage, ONBOARDING, SIGNED_OUT } from '@/test/fixtures'
import { renderApp } from '@/test/render-app'
import { continueWithGoogle } from './google'

vi.mock('./google', () => ({ continueWithGoogle: vi.fn(() => Promise.resolve()) }))

let api: ReturnType<typeof mockApi>

beforeEach(() => {
  vi.mocked(continueWithGoogle).mockClear()
  api = mockApi({
    'GET /workspaces/admission': SIGNED_OUT,
    'POST /auth/sign-in/email': {},
    'GET /leads': leadPage(),
    'GET /leads/fields': FIELDS,
  })
})

async function signIn(url = '/login') {
  const app = renderApp(url)
  await app.user.type(await screen.findByLabelText('Email'), 'owner@local.test')
  await app.user.type(screen.getByLabelText('Password'), 'correct horse')
  return { ...app, submit: () => app.user.click(screen.getByRole('button', { name: 'Sign in' })) }
}

describe('login', () => {
  it('signs in with the cookie and goes to Leads', async () => {
    const { currentUrl, submit } = await signIn()
    api.on('GET /workspaces/admission', ADMITTED)
    await submit()

    await waitFor(() => expect(currentUrl()).toBe('/leads'))
    const [request] = api.to('POST /auth/sign-in/email')
    expect(request?.body).toEqual({ email: 'owner@local.test', password: 'correct horse' })
    expect(request?.credentials).toBe('include')
    expect(localStorage).toHaveLength(0)
  })

  it('returns to the page that asked for a sign-in', async () => {
    const { currentUrl, submit } = await signIn('/login?returnUrl=%2Fleads%3Fstatus%3Dnew')
    api.on('GET /workspaces/admission', ADMITTED)
    await submit()

    await waitFor(() => expect(currentUrl()).toBe('/leads?status=new'))
  })

  it.each(['https://evil.test', '//evil.test', '/\\evil.test'])(
    'does not follow a return address of %s',
    async (returnUrl) => {
      const query = new URLSearchParams({ returnUrl })
      const { currentUrl, submit } = await signIn(`/login?${query}`)
      api.on('GET /workspaces/admission', ADMITTED)
      await submit()

      await waitFor(() => expect(currentUrl()).toBe('/leads'))
    },
  )

  it('sends an account with no workspace to create one', async () => {
    const { currentUrl, submit } = await signIn('/login?returnUrl=%2Fsettings')
    api.on('GET /workspaces/admission', ONBOARDING)
    await submit()

    await waitFor(() => expect(currentUrl()).toBe('/create-organization'))
  })

  it('shows what the API refused and stays, without the redirect a lost session gets', async () => {
    api.on('POST /auth/sign-in/email', () =>
      json({ code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' }, 401),
    )
    const { currentUrl, submit } = await signIn('/login?returnUrl=%2Fsettings')
    await submit()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Sign in failed')
    expect(alert).toHaveTextContent('Invalid email or password')
    expect(currentUrl()).toBe('/login?returnUrl=%2Fsettings')
  })

  it('does not call it a refusal when the session cannot be read afterwards', async () => {
    const { submit } = await signIn()
    api.on('GET /workspaces/admission', () => json({}, 500))
    await submit()

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Could not open leads')
    expect(alert).toHaveTextContent('You are signed in, but the next page did not load.')
  })

  it('says so when the browser drops the session cookie', async () => {
    const { submit } = await signIn()
    await submit()

    expect(await screen.findByRole('alert')).toHaveTextContent('Allow cookies for this site')
  })

  it('checks the fields before it asks the API', async () => {
    const { user } = renderApp('/login')
    await user.click(await screen.findByRole('button', { name: 'Sign in' }))

    expect(await screen.findByText('Enter your email.')).toBeInTheDocument()
    expect(screen.getByText('Enter your password.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveFocus()
    expect(screen.getByLabelText('Email')).toBeInvalid()
    expect(api.to('POST /auth/sign-in/email')).toHaveLength(0)
  })

  it('sends one request however often the button is pressed', async () => {
    const reply = deferred<Response>()
    api.on('POST /auth/sign-in/email', () => reply.promise)
    const { user, submit } = await signIn()
    await submit()

    const button = await screen.findByRole('button', { name: /Signing in/ })
    expect(button).toBeDisabled()
    await user.click(button)
    expect(api.to('POST /auth/sign-in/email')).toHaveLength(1)
    reply.resolve(json({}, 401))
  })

  it.each([
    ['access_denied', 'Google sign-in was cancelled.'],
    ['unable_to_link_account', 'Google could not be linked to this account.'],
    [
      'account_already_linked_to_different_user',
      'That Google account is already linked to a different user.',
    ],
    ['email_does_not_match', 'The Google email does not match this account.'],
    ['email_not_found', 'Google did not return an email address.'],
    ['constructor', 'Google sign-in did not finish.'],
  ])('explains ?error=%s without showing the code', async (code, message) => {
    renderApp(`/login?error=${code}`)

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(message)
    expect(alert).not.toHaveTextContent(code)
  })

  it.each([
    ['/leads/lead-1', '/leads/lead-1'],
    ['//evil.test', '/leads'],
  ])('given a return address of %s, tells Google to come back to %s', async (returnUrl, to) => {
    const { user } = renderApp(`/login?${new URLSearchParams({ returnUrl })}`)
    await user.click(await screen.findByRole('button', { name: 'Continue with Google' }))
    expect(continueWithGoogle).toHaveBeenLastCalledWith(to)
  })

  it('shows why Google could not start', async () => {
    vi.mocked(continueWithGoogle).mockRejectedValueOnce(new Error('Provider not found'))
    const { user } = renderApp('/login')
    await user.click(await screen.findByRole('button', { name: 'Continue with Google' }))

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('Google sign-in failed')).toBeInTheDocument()
    expect(alert).toHaveTextContent('Provider not found')
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeEnabled()
  })
})
