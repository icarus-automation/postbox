import { describe, expect, it, vi } from 'vitest'
import { json, mockApi } from '@/test/api-mock'
import { api, ApiError, errorMessage, setUnauthorizedHandler } from './api'

describe('api', () => {
  it('sends JSON with the session cookie and leaves out empty parameters', async () => {
    const mock = mockApi({ 'GET /leads': { ok: true } })
    await api('/leads', { params: { page: 2, archived: false, status: null, channel: undefined } })

    expect(mock.requests[0]?.search.toString()).toBe('page=2&archived=false')
    expect(mock.requests[0]?.credentials).toBe('include')
  })

  it('takes an empty answer', async () => {
    mockApi({ 'DELETE /blog/tags/1': () => new Response(null, { status: 204 }) })
    await expect(api('/blog/tags/1', { method: 'DELETE' })).resolves.toBeNull()
  })

  it.each([
    [{ message: 'Name is taken' }, 'Name is taken'],
    [{ message: ['name is too long', 'slug is taken'] }, 'name is too long. slug is taken'],
    [{}, 'Fallback.'],
    [null, 'Fallback.'],
  ])('reads %j as %s', (body, message) => {
    expect(errorMessage(new ApiError(400, body), 'Fallback.')).toBe(message)
  })

  it('says when the API cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const error: unknown = await api('/leads').catch((cause: unknown) => cause)

    expect(error).toMatchObject({ status: 0 })
    expect(errorMessage(error, 'Fallback.')).toMatch(/^Cannot reach the API\./)
  })

  it('reports a 401 everywhere but under /auth/', async () => {
    const unauthorized = vi.fn()
    setUnauthorizedHandler(unauthorized)
    mockApi({
      'POST /auth/sign-in/email': () => json({}, 401),
      'GET /leads': () => json({}, 401),
    })

    await expect(api('/auth/sign-in/email', { method: 'POST' })).rejects.toThrow()
    expect(unauthorized).not.toHaveBeenCalled()
    await expect(api('/leads')).rejects.toThrow()
    expect(unauthorized).toHaveBeenCalledOnce()
  })
})
