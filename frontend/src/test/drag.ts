import { screen } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { vi } from 'vitest'

const ROW_HEIGHT = 50

/** Gives each table row a place below the last, which jsdom does not and dragging needs. */
export function stackRows(): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const row = this.closest('tr')
    const index = row?.parentElement ? [...row.parentElement.children].indexOf(row) : 0
    return new DOMRect(0, index * ROW_HEIGHT, 400, ROW_HEIGHT)
  })
}

/** Moves a row down one place with the keyboard, to `place`, counted from 1. */
export async function dragDown(user: UserEvent, name: string, place: number): Promise<void> {
  screen.getByRole('button', { name: `Drag ${name}` }).focus()
  await user.keyboard('[Space]')
  await screen.findByText(new RegExp(`^${name} moved to ${place - 1} of`))
  await user.keyboard('[ArrowDown]')
  await screen.findByText(new RegExp(`^${name} moved to ${place} of`))
  await user.keyboard('[Space]')
}
