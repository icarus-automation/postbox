import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { json, mockApi } from '@/test/api-mock'
import { dragDown, stackRows } from '@/test/drag'
import { ADMITTED, admittedAs, TEAM } from '@/test/fixtures'
import { renderApp } from '@/test/render-app'
import type { Collection } from '../collections'

const ONE = '/collections/collection-1'
const EMPTY: Collection = { ...TEAM, fields: [], entryCount: 0 }

let api: ReturnType<typeof mockApi>

beforeEach(() => {
  api = mockApi({
    'GET /workspaces/admission': ADMITTED,
    'GET /collections': [TEAM],
    'GET /leads': { data: [], meta: { total: 0, page: 1, limit: 20, lastPage: 1 } },
    'GET /leads/fields': [],
  })
})

type App = ReturnType<typeof renderApp>

/** Answers a change, and has the collections read `after` from then on. */
function answers(route: string, ...after: Collection[]) {
  api.on(route, () => {
    api.on('GET /collections', after)
    return route.startsWith('POST') ? json(after[0] ?? {}) : new Response(null, { status: 204 })
  })
}

async function fill({ user }: App, field: string, text: string) {
  await user.clear(await screen.findByRole('textbox', { name: field }))
  await user.click(screen.getByRole('textbox', { name: field }))
  await user.paste(text)
}

async function openFields(): Promise<App> {
  const app = renderApp('/settings/collections/team')
  await screen.findByRole('table', { name: 'Fields of Team' })
  return app
}

const rows = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getByRole('rowheader').textContent)

describe('collections in Settings', () => {
  it('sends a member back, because the API refuses them', async () => {
    api.on('GET /workspaces/admission', admittedAs('member'))
    const { currentUrl } = renderApp('/settings/collections')
    await screen.findByRole('heading', { level: 1, name: /Leads/ })
    expect(currentUrl()).toBe('/leads')
  })

  it('adds one with a key from its name, then opens it for its fields', async () => {
    api.on('GET /collections', [])
    answers('POST /collections', { ...EMPTY, name: 'Case studies', key: 'case-studies' })
    const app = renderApp('/settings/collections')
    expect(await screen.findByRole('heading', { name: 'No collections yet' })).toBeInTheDocument()

    await app.user.click(screen.getByRole('button', { name: 'Add collection' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add collection' })
    await fill(app, 'Name', 'Case studies')
    expect(within(dialog).getByRole('textbox', { name: 'Key' })).toHaveValue('case-studies')
    await app.user.click(within(dialog).getByRole('combobox', { name: 'Order' }))
    await app.user.click(await screen.findByRole('option', { name: 'Manual order' }))
    await app.user.click(within(dialog).getByRole('button', { name: 'Add collection' }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Case studies' }),
    ).toBeInTheDocument()
    expect(app.currentUrl()).toBe('/settings/collections/case-studies')
    expect(api.to('POST /collections')[0]?.body).toEqual({
      name: 'Case studies',
      key: 'case-studies',
      order: 'manual',
    })
  })

  it('says at the key that another collection has it', async () => {
    api.on('POST /collections', () =>
      json({ message: 'Another collection already uses this key' }, 409),
    )
    const app = renderApp('/settings/collections')
    await app.user.click(await screen.findByRole('button', { name: 'Add collection' }))
    const dialog = await screen.findByRole('dialog')
    await fill(app, 'Name', 'Team')
    await app.user.click(within(dialog).getByRole('button', { name: 'Add collection' }))
    expect(
      await within(dialog).findByText('Another collection already uses this key.'),
    ).toBeInTheDocument()
    expect(within(dialog).getByRole('textbox', { name: 'Key' })).toBeInvalid()
  })
})

describe('one collection', () => {
  it('is renamed without touching its key', async () => {
    answers(`PATCH ${ONE}`, { ...TEAM, name: 'People' })
    const app = await openFields()
    await app.user.click(screen.getByRole('button', { name: 'Rename' }))
    const dialog = await screen.findByRole('dialog', { name: 'Rename Team' })
    expect(within(dialog).queryByRole('textbox', { name: 'Key' })).not.toBeInTheDocument()
    await fill(app, 'Name', 'People')
    await app.user.click(within(dialog).getByRole('button', { name: 'Rename' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'People' })).toBeInTheDocument()
    expect(api.to(`PATCH ${ONE}`)[0]?.body).toEqual({ name: 'People' })
  })

  it('can be deleted only once it is empty', async () => {
    await openFields()
    const button = screen.getByRole('button', { name: 'Delete collection' })
    expect(button).toBeDisabled()
    expect(button).toHaveAccessibleDescription(
      'It still has 2 entries. Delete them first, archived ones included.',
    )
  })

  it('is deleted after a confirm', async () => {
    api.on('GET /collections', [EMPTY])
    answers(`DELETE ${ONE}`)
    const app = renderApp('/settings/collections/team')
    await app.user.click(await screen.findByRole('button', { name: 'Delete collection' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete Team?' })
    await app.user.click(within(dialog).getByRole('button', { name: 'Delete collection' }))
    expect(await screen.findByRole('heading', { name: 'No collections yet' })).toBeInTheDocument()
    expect(app.currentUrl()).toBe('/settings/collections')
  })
})

describe('its fields', () => {
  it('offers every type, with image among them, and adds a unique one', async () => {
    answers(`POST ${ONE}/fields`, TEAM)
    const app = await openFields()
    await app.user.click(screen.getByRole('button', { name: 'Add field' }))
    const sheet = await screen.findByRole('dialog', { name: 'Add field' })
    await app.user.click(within(sheet).getByRole('combobox', { name: 'Type' }))
    expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual([
      'Text',
      'Long text',
      'Number',
      'Select',
      'URL',
      'Email',
      'Yes/no',
      'Date',
      'Image',
    ])
    await app.user.click(screen.getByRole('option', { name: 'Number' }))
    await fill(app, 'Label', 'Badge number')
    await app.user.click(within(sheet).getByRole('checkbox', { name: 'Unique' }))
    await app.user.click(within(sheet).getByRole('button', { name: 'Add field' }))

    expect(await screen.findByText('Added Badge number')).toBeInTheDocument()
    expect(api.to(`POST ${ONE}/fields`)[0]?.body).toEqual({
      key: 'badgeNumber',
      label: 'Badge number',
      type: 'number',
      isRequired: false,
      isUnique: true,
    })
  })

  it('shows why a required field is refused once there are entries', async () => {
    const why = 'This collection already has entries, and none of them has a value for a new field.'
    api.on(`POST ${ONE}/fields`, () => json({ message: why }, 409))
    const app = await openFields()
    await app.user.click(screen.getByRole('button', { name: 'Add field' }))
    const sheet = await screen.findByRole('dialog', { name: 'Add field' })
    await fill(app, 'Label', 'Title')
    await app.user.click(within(sheet).getByRole('checkbox', { name: 'Required' }))
    await app.user.click(within(sheet).getByRole('button', { name: 'Add field' }))
    expect(await within(sheet).findByRole('alert')).toHaveTextContent(why)
  })

  it('edits all but the type and the key', async () => {
    answers(`PATCH ${ONE}/fields/field-email`, TEAM)
    const app = await openFields()
    await app.user.click(screen.getByRole('button', { name: 'Edit Email' }))
    const sheet = await screen.findByRole('dialog', { name: 'Edit Email' })
    expect(within(sheet).getByRole('combobox', { name: 'Type' })).toBeDisabled()
    expect(within(sheet).queryByRole('textbox', { name: 'Key' })).not.toBeInTheDocument()
    await fill(app, 'Label', 'Work email')
    await app.user.click(within(sheet).getByRole('button', { name: 'Save field' }))
    expect(await screen.findByText('Saved Work email')).toBeInTheDocument()
    expect(api.to(`PATCH ${ONE}/fields/field-email`)[0]?.body).toEqual({
      label: 'Work email',
      isRequired: false,
      isUnique: true,
    })
  })

  it('warns that deleting one removes its values, then deletes it', async () => {
    answers(`DELETE ${ONE}/fields/field-email`, {
      ...TEAM,
      fields: TEAM.fields.filter(({ key }) => key !== 'email'),
    })
    const app = await openFields()
    await app.user.click(screen.getByRole('button', { name: 'Delete Email' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete Email?' })
    expect(dialog).toHaveTextContent('Its value is removed from every entry.')
    await app.user.click(within(dialog).getByRole('button', { name: 'Delete field' }))
    await waitFor(() => expect(rows()).toEqual(['Name', 'Photo', 'Remote', 'Office']))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add field' })).toHaveFocus())
  })

  it('saves the whole order in one request after a drag', async () => {
    stackRows()
    const [name, email, ...rest] = TEAM.fields
    if (!name || !email) throw new Error('The fixture has no fields')
    answers(`PUT ${ONE}/fields/order`, { ...TEAM, fields: [email, name, ...rest] })
    const { user } = await openFields()
    await dragDown(user, 'Name', 2)
    await waitFor(() => expect(rows().slice(0, 2)).toEqual(['Email', 'Name']))
    expect(api.to(`PUT ${ONE}/fields/order`).map(({ body }) => body)).toEqual([
      { ids: [email, name, ...rest].map(({ id }) => id) },
    ])
  })
})
