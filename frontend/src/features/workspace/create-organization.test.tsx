import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deferred, json, mockApi, type RecordedRequest } from '@/test/api-mock'
import { ADMITTED, FIELDS, leadPage, ONBOARDING, SIGNED_OUT } from '@/test/fixtures'
import { renderApp } from '@/test/render-app'

let api: ReturnType<typeof mockApi>

const available = ({ body }: RecordedRequest) =>
  json({ outcome: 'available', slug: (body as { slug: string }).slug })
const previews = () =>
  api.to('POST /workspaces/slug-preview').map(({ body }) => (body as { slug: string }).slug)
const createButton = () => screen.getByRole('button', { name: /Create workspace/ })

beforeEach(() => {
  api = mockApi({
    'GET /workspaces/admission': ONBOARDING,
    'POST /workspaces/slug-preview': available,
    'POST /workspaces': () => {
      api.on('GET /workspaces/admission', ADMITTED)
      return json({}, 201)
    },
    'GET /leads': leadPage(),
    'GET /leads/fields': FIELDS,
  })
})

async function open() {
  const app = renderApp('/create-organization')
  await screen.findByRole('heading', { name: "Let's create your organization." })
  return app
}

describe('the workspace URL', () => {
  it('follows the name until someone types their own', async () => {
    const { user } = await open()
    const name = screen.getByLabelText('Organization name')
    const slug = screen.getByLabelText('Workspace URL')

    await user.type(name, 'Acme Inc')
    expect(slug).toHaveValue('acme-inc')

    await user.clear(slug)
    await user.type(slug, 'ACME')
    expect(slug).toHaveValue('acme')
    await user.type(name, ' Two')
    expect(slug).toHaveValue('acme')
  })

  describe('with the clock held', () => {
    beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }))
    afterEach(() => vi.useRealTimers())

    it('is checked once, 200ms after the last key', async () => {
      await open()
      const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
      await user.type(screen.getByLabelText('Organization name'), 'Acme')
      expect(previews()).toEqual([])

      await act(() => vi.advanceTimersByTimeAsync(250))
      expect(previews()).toEqual(['acme'])
    })
  })

  it('says when it is taken, and keeps the button off', async () => {
    api.on('POST /workspaces/slug-preview', { outcome: 'taken', slug: 'acme' })
    const { user } = await open()
    await user.type(screen.getByLabelText('Organization name'), 'Acme')

    expect(await screen.findByText('That workspace URL is taken.')).toBeInTheDocument()
    expect(createButton()).toBeDisabled()
  })

  it('says when it is not a valid address', async () => {
    api.on('POST /workspaces/slug-preview', { outcome: 'invalid' })
    const { user } = await open()
    await user.type(screen.getByLabelText('Workspace URL'), 'a_b')

    expect(await screen.findByText('Use letters, numbers, and hyphens.')).toBeInTheDocument()
  })

  it('says when it is too long, without asking the API', async () => {
    const { user } = await open()
    await user.type(screen.getByLabelText('Workspace URL'), 'a'.repeat(41))

    expect(await screen.findByText('Use 40 characters or fewer.')).toBeInTheDocument()
    expect(previews()).not.toContain('a'.repeat(41))
  })

  it('offers another try when the check fails', async () => {
    api.on('POST /workspaces/slug-preview', () => json({}, 500))
    const { user } = await open()
    await user.type(screen.getByLabelText('Organization name'), 'Acme')
    expect(await screen.findByText('Could not check this workspace URL.')).toBeInTheDocument()
    expect(createButton()).toBeDisabled()

    api.on('POST /workspaces/slug-preview', available)
    await user.click(screen.getByRole('button', { name: 'Check again' }))
    await waitFor(() => expect(createButton()).toBeEnabled())
  })
})

describe('the Create workspace button', () => {
  it('waits for a name and for an answer about the URL on screen', async () => {
    const { user } = await open()
    expect(createButton()).toBeDisabled()

    // A free URL alone is not enough.
    await user.type(screen.getByLabelText('Workspace URL'), 'acme')
    await waitFor(() => expect(previews()).toEqual(['acme']))
    expect(createButton()).toBeDisabled()

    await user.type(screen.getByLabelText('Organization name'), 'Acme')
    await waitFor(() => expect(createButton()).toBeEnabled())

    // The last answer was about another URL, so it no longer counts.
    const answer = deferred<Response>()
    api.on('POST /workspaces/slug-preview', () => answer.promise)
    await user.type(screen.getByLabelText('Workspace URL'), '-two')
    expect(createButton()).toBeDisabled()

    await waitFor(() => expect(previews()).toEqual(['acme', 'acme-two']))
    expect(createButton()).toBeDisabled()
    answer.resolve(json({ outcome: 'available', slug: 'acme-two' }))
    await waitFor(() => expect(createButton()).toBeEnabled())
  })
})

describe('creating the workspace', () => {
  it('sends the details, reads admission again and opens Leads', async () => {
    const { user, currentUrl } = await open()
    await user.type(screen.getByLabelText('Organization name'), ' Acme Inc ')
    await waitFor(() => expect(createButton()).toBeEnabled())
    await user.click(createButton())

    await waitFor(() => expect(currentUrl()).toBe('/leads'))
    expect(api.to('POST /workspaces')[0]?.body).toEqual({
      name: 'Acme Inc',
      slug: 'acme-inc',
      website: null,
      logoHoldKey: null,
    })
    expect(api.to('GET /workspaces/admission')).toHaveLength(2)
  })

  it('puts the logo in storage first, without the session cookie', async () => {
    api.on('POST /workspaces/logo-holds', {
      uploadUrl: 'https://storage.test/logos/1?signature=abc',
      storageKey: 'logos/1',
      headers: { 'Content-Type': 'image/png' },
    })
    api.on('PUT https://storage.test/logos/1', () => new Response(null))
    const { user, currentUrl } = await open()
    const file = new File(['logo'], 'acme.png', { type: 'image/png' })

    await user.type(screen.getByLabelText('Organization name'), 'Acme')
    await user.upload(screen.getByLabelText(/Upload your company logo/), file)
    expect(screen.getByText('acme.png')).toBeInTheDocument()
    await waitFor(() => expect(createButton()).toBeEnabled())
    await user.click(createButton())
    await waitFor(() => expect(currentUrl()).toBe('/leads'))

    expect(api.to('POST /workspaces/logo-holds')[0]?.body).toEqual({
      contentType: 'image/png',
      byteSize: 4,
    })
    const [upload] = api.to('PUT https://storage.test/logos/1')
    expect(upload?.credentials).toBe('omit')
    expect(upload?.headers.get('Content-Type')).toBe('image/png')
    expect(upload?.body).toBe(file)
    expect(api.to('POST /workspaces')[0]?.body).toMatchObject({ logoHoldKey: 'logos/1' })
  })

  it('creates nothing when the logo does not upload', async () => {
    api.on('POST /workspaces/logo-holds', {
      uploadUrl: 'https://storage.test/logos/1',
      storageKey: 'logos/1',
      headers: {},
    })
    api.on('PUT https://storage.test/logos/1', () => new Response(null, { status: 403 }))
    const { user } = await open()
    await user.type(screen.getByLabelText('Organization name'), 'Acme')
    await user.upload(
      screen.getByLabelText(/Upload your company logo/),
      new File(['logo'], 'acme.png', { type: 'image/png' }),
    )
    await waitFor(() => expect(createButton()).toBeEnabled())
    await user.click(createButton())

    expect(await screen.findByText(/The logo did not upload/)).toBeInTheDocument()
    expect(api.to('POST /workspaces')).toHaveLength(0)
  })

  it('refuses a logo that is too big, beside the logo', async () => {
    const { user } = await open()
    const file = new File(['x'], 'big.png', { type: 'image/png' })
    Object.defineProperty(file, 'size', { value: 5_000_001 })
    await user.upload(screen.getByLabelText(/Upload your company logo/), file)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Use a PNG, JPG, WebP, or GIF up to 5MB.',
    )
    expect(screen.queryByText('Workspace not created')).not.toBeInTheDocument()
    expect(screen.queryByText('big.png')).not.toBeInTheDocument()
  })

  it('checks the URL again when someone else took it first', async () => {
    const { user, currentUrl } = await open()
    await user.type(screen.getByLabelText('Organization name'), 'Acme')
    await waitFor(() => expect(createButton()).toBeEnabled())

    api.on('POST /workspaces', () => json({ message: 'That workspace URL is taken' }, 409))
    api.on('POST /workspaces/slug-preview', { outcome: 'taken', slug: 'acme' })
    await user.click(createButton())

    expect(await screen.findByText('Workspace not created')).toBeInTheDocument()
    expect(await screen.findByText('That workspace URL is taken.')).toBeInTheDocument()
    expect(createButton()).toBeDisabled()
    expect(currentUrl()).toBe('/create-organization')
  })

  it('refuses a website that is not a link', async () => {
    const { user } = await open()
    await user.type(screen.getByLabelText('Organization name'), 'Acme')
    await user.type(screen.getByLabelText('Company website'), 'acme.test')
    await waitFor(() => expect(createButton()).toBeEnabled())
    await user.click(createButton())

    expect(
      await screen.findByText('Enter a link that starts with http:// or https://.'),
    ).toBeInTheDocument()
    expect(api.to('POST /workspaces')).toHaveLength(0)
  })

  it('lets someone with a workspace sign in to it instead', async () => {
    api.on('POST /auth/sign-out', () => {
      api.on('GET /workspaces/admission', SIGNED_OUT)
      return json({})
    })
    const { user, currentUrl } = await open()
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(currentUrl()).toBe('/login'))
  })
})
