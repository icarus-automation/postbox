import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { json, mockApi } from '@/test/api-mock'
import { ONBOARDING, SIGNED_OUT } from '@/test/fixtures'
import { renderApp } from '@/test/render-app'

let api: ReturnType<typeof mockApi>

beforeEach(() => {
  api = mockApi({ 'GET /workspaces/admission': SIGNED_OUT, 'POST /auth/sign-up/email': {} })
})

async function fillIn(details: { name?: string; email?: string; password?: string } = {}) {
  const { name = '  Ada Lovelace ', email = 'ada@local.test', password = 'long enough' } = details
  const app = renderApp('/sign-up')
  await app.user.type(await screen.findByLabelText('Name'), name)
  await app.user.type(screen.getByLabelText('Email'), email)
  await app.user.type(screen.getByLabelText('Password'), password)
  await app.user.click(screen.getByRole('button', { name: 'Create account' }))
  return app
}

describe('sign up', () => {
  it('creates the account and goes on to the workspace', async () => {
    api.on('POST /auth/sign-up/email', () => {
      api.on('GET /workspaces/admission', ONBOARDING)
      return json({})
    })
    const { currentUrl } = await fillIn()

    await waitFor(() => expect(currentUrl()).toBe('/create-organization'))
    expect(api.to('POST /auth/sign-up/email')[0]?.body).toEqual({
      name: 'Ada Lovelace',
      email: 'ada@local.test',
      password: 'long enough',
    })
  })

  it('swaps the password hint for the error', async () => {
    await fillIn({ password: 'short' })

    expect(await screen.findByText('Use at least 8 characters.')).toBeInTheDocument()
    expect(screen.queryByText('At least 8 characters.')).not.toBeInTheDocument()
    expect(api.to('POST /auth/sign-up/email')).toHaveLength(0)
  })

  it.each([
    [
      'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL',
      'User already exists. Use another email.',
      'Email',
      'This email already has an account. Sign in instead.',
    ],
    [
      'VALIDATION_ERROR',
      '[body.email] Invalid email address',
      'Email',
      'Enter a valid email address.',
    ],
    ['PASSWORD_TOO_LONG', 'Password too long', 'Password', 'Use 128 characters or fewer.'],
  ])('puts %s on the field it is about', async (code, message, label, shown) => {
    api.on('POST /auth/sign-up/email', () => json({ code, message }, 422))
    await fillIn()

    expect(await screen.findByText(shown)).toBeInTheDocument()
    expect(screen.getByLabelText(label)).toBeInvalid()
    expect(screen.queryByText('Sign up failed')).not.toBeInTheDocument()
  })
})
