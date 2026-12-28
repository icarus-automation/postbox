import { afterEach, describe, expect, it, vi } from 'vitest'
import { json, mockApi } from '@/test/api-mock'
import { continueWithGoogle } from './google'

describe('continueWithGoogle', () => {
  afterEach(() => vi.restoreAllMocks())

  it.each([
    [undefined, '/', '/login'],
    ['/leads/lead-1', '/leads/lead-1', '/login?returnUrl=%2Fleads%2Flead-1'],
  ])('asks Better Auth to come back to this app from %s', async (returnUrl, done, failed) => {
    // No `url` in the answer, so the client does not leave the page.
    const api = mockApi({ 'POST /auth/sign-in/social': { redirect: false } })
    await continueWithGoogle(returnUrl)

    const [request] = api.to('POST /auth/sign-in/social')
    expect(request?.credentials).toBe('include')
    expect(request?.body).toMatchObject({
      provider: 'google',
      callbackURL: `${window.location.origin}${done}`,
      errorCallbackURL: `${window.location.origin}${failed}`,
    })
  })

  it('throws what the API said', async () => {
    mockApi({
      'POST /auth/sign-in/social': () => json({ message: 'Provider not found' }, 404),
    })
    await expect(continueWithGoogle(undefined)).rejects.toThrow('Provider not found')
  })
})
