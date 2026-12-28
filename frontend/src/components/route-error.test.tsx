import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reloadPage } from '@/lib/reload-page'
import { RouteError } from './route-error'

vi.mock('@/lib/reload-page', () => ({ reloadPage: vi.fn() }))

beforeEach(() => vi.mocked(reloadPage).mockClear())

const show = (message: string) =>
  render(<RouteError error={new Error(message)} reset={() => undefined} />)

describe('RouteError', () => {
  it.each([
    'Failed to fetch dynamically imported module: https://postbox.test/assets/leads-abc.js',
    'error loading dynamically imported module: https://postbox.test/assets/leads-abc.js',
    'Importing a module script failed.',
    "'text/html' is not a valid JavaScript MIME type.",
    'Unable to preload CSS for /assets/leads-abc.css',
  ])('reloads for new code after "%s"', (message) => {
    show(message)
    expect(reloadPage).toHaveBeenCalledOnce()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('does not reload over and over, and lets the person decide', async () => {
    show('Importing a module script failed.').unmount()
    show('Importing a module script failed.')
    expect(reloadPage).toHaveBeenCalledOnce()
    expect(screen.getByRole('heading', { name: 'This page did not load' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Reload' }))
    expect(reloadPage).toHaveBeenCalledTimes(2)
  })

  it('never reloads by itself for a bug in the screen', () => {
    show("Cannot read properties of undefined (reading 'map')")
    expect(reloadPage).not.toHaveBeenCalled()
    expect(
      screen.getByRole('heading', { name: 'Something went wrong on this page' }),
    ).toBeInTheDocument()
  })
})
