import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { json, mockApi, type RecordedRequest } from '@/test/api-mock'
import { ADMITTED, admittedAs, FIELDS } from '@/test/fixtures'
import { renderApp } from '@/test/render-app'

let api: ReturnType<typeof mockApi>

beforeEach(() => {
  api = mockApi({
    'GET /workspaces/admission': ADMITTED,
    'GET /leads/fields': FIELDS,
    'GET /blog/categories': [
      { id: 'c1', name: 'News', slug: 'news', postCount: 2 },
      { id: 'c2', name: 'Guides', slug: 'guides', postCount: 0 },
    ],
    'GET /blog/tags': [{ id: 't1', name: 'Hiring', slug: 'hiring', postCount: 1 }],
    'GET /integration-key': { key: 'pk_live_1' },
    'GET /api-keys': [],
  })
})

describe('settings home', () => {
  const sections = async () => {
    await screen.findByRole('heading', { level: 1, name: 'Settings' })
    return screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)
  }

  it('shows every section to an owner', async () => {
    renderApp('/settings')
    expect(await sections()).toEqual([
      'General',
      'Website',
      'Blog',
      'Leads',
      'Collections',
      'Advanced',
    ])
  })

  it('hides Website, Collections and Advanced from a member', async () => {
    api.on('GET /workspaces/admission', admittedAs('member'))
    renderApp('/settings')
    expect(await sections()).toEqual(['General', 'Blog', 'Leads'])
  })
})

describe('organization', () => {
  it('saves the profile, says so, and updates the header', async () => {
    api.on('POST /workspaces/profile', ({ body }: RecordedRequest) => {
      const { name } = body as { name: string }
      api.on('GET /workspaces/admission', {
        ...ADMITTED,
        workspace: { ...ADMITTED.workspace, name },
      })
      return json({})
    })
    const { user } = renderApp('/settings/organization')
    const name = await screen.findByLabelText('Organization name')
    await user.clear(name)
    await user.type(name, ' Acme Two ')
    await user.clear(screen.getByLabelText('Company website'))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Changes saved')).toBeInTheDocument()
    expect(api.to('POST /workspaces/profile')[0]?.body).toEqual({
      name: 'Acme Two',
      website: null,
      logo: { kind: 'unchanged' },
    })
    expect(await screen.findByRole('link', { name: 'Acme Two' })).toBeInTheDocument()
  })

  it('clears the logo only on save, and lets someone change their mind', async () => {
    api.on('GET /workspaces/admission', {
      ...ADMITTED,
      workspace: { ...ADMITTED.workspace, logoUrl: 'https://storage.test/logo.png' },
    })
    api.on('POST /workspaces/profile', {})
    const { user } = renderApp('/settings/organization')
    await user.click(await screen.findByRole('button', { name: 'Remove logo' }))
    expect(screen.getByText('Your logo goes away when you save.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Keep logo' }))
    await user.click(screen.getByRole('button', { name: 'Remove logo' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    await screen.findByText('Changes saved')
    expect(api.to('POST /workspaces/profile')[0]?.body).toMatchObject({ logo: { kind: 'clear' } })
  })

  it('is read-only for a member', async () => {
    api.on('GET /workspaces/admission', admittedAs('member'))
    renderApp('/settings/organization')
    expect(await screen.findByLabelText('Organization name')).toBeDisabled()
    expect(screen.getByLabelText('Company website')).toHaveValue('https://acme.test')
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
    expect(screen.getByText('An owner or admin can change these.')).toBeInTheDocument()
  })

  it('sets a password for an account that has none, then drops the form', async () => {
    api.on('GET /workspaces/admission', { ...ADMITTED, password: 'open' })
    api.on('POST /account/password', () => {
      api.on('GET /workspaces/admission', ADMITTED)
      return json({})
    })
    const { user } = renderApp('/settings/organization')
    await user.type(await screen.findByLabelText('Password'), 'long enough')
    await user.click(screen.getByRole('button', { name: 'Set password' }))

    expect(await screen.findByText('Password set')).toBeInTheDocument()
    expect(api.to('POST /account/password')[0]?.body).toEqual({ newPassword: 'long enough' })
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Set a password' })).not.toBeInTheDocument(),
    )
  })
})

describe('lead fields', () => {
  async function openDialog() {
    const app = renderApp('/settings/lead-fields')
    await app.user.click(await screen.findByRole('button', { name: 'Add field' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add field' })
    return {
      ...app,
      dialog,
      add: () => app.user.click(within(dialog).getByRole('button', { name: 'Add field' })),
    }
  }

  it('shows the name of each type and nothing more', async () => {
    renderApp('/settings/lead-fields')
    const table = await screen.findByRole('table', { name: 'Lead fields' })
    const row = within(table).getByRole('row', { name: /Tier/ })
    expect(
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['Select', 'No', 'tier'])
    expect(within(table).queryByText(/Silver/)).not.toBeInTheDocument()
  })

  it('shows a member the fields and no way to add one, which the API refuses', async () => {
    api.on('GET /workspaces/admission', admittedAs('member'))
    renderApp('/settings/lead-fields')
    expect(await screen.findByRole('table', { name: 'Lead fields' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add field' })).not.toBeInTheDocument()
    expect(screen.getByText('An owner or admin can add lead fields here.')).toBeInTheDocument()
  })

  it('adds a field with a key made from the label, and keeps the key out of the way', async () => {
    api.on('POST /leads/fields', ({ body }: RecordedRequest) =>
      json({
        id: 'f9',
        isReadOnly: false,
        isSystem: false,
        position: 99,
        options: [],
        ...(body as object),
      }),
    )
    const { user, dialog, add } = await openDialog()
    expect(within(dialog).getByRole('button', { name: 'Advanced' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )
    await user.type(within(dialog).getByLabelText('Label'), 'Number of seats')
    await add()

    expect(await screen.findByText('Added Number of seats.')).toBeInTheDocument()
    expect(api.to('POST /leads/fields')[0]?.body).toEqual({
      key: 'numberOfSeats',
      label: 'Number of seats',
      type: 'text',
      isRequired: false,
    })
    expect(await screen.findByRole('row', { name: /Number of seats/ })).toBeInTheDocument()
  })

  it('offers email and yes/no, and leaves images to collections', async () => {
    const { user, dialog } = await openDialog()
    await user.click(within(dialog).getByLabelText('Type'))
    const types = (await screen.findAllByRole('option')).map((option) => option.textContent)
    expect(types).toEqual([
      'Text',
      'Long text',
      'Number',
      'Select',
      'URL',
      'Email',
      'Yes/no',
      'Date',
    ])
  })

  it('opens Advanced when the key is the problem', async () => {
    const { user, dialog, add } = await openDialog()
    // `email` is a built-in field's key.
    await user.type(within(dialog).getByLabelText('Label'), 'Email')
    await add()

    expect(await within(dialog).findByText('Another field already uses this key.')).toBeVisible()
    const key = within(dialog).getByLabelText('Key')
    await waitFor(() => expect(key).toHaveFocus())
    expect(api.to('POST /leads/fields')).toHaveLength(0)
  })

  it('stops following the label once someone types a key, until they clear it', async () => {
    const { user, dialog } = await openDialog()
    await user.click(within(dialog).getByRole('button', { name: 'Advanced' }))
    const label = within(dialog).getByLabelText('Label')
    const key = within(dialog).getByLabelText('Key')

    await user.type(label, 'Deal')
    expect(key).toHaveValue('deal')
    await user.type(key, 'X')
    await user.type(label, ' size')
    expect(key).toHaveValue('dealX')
    await user.clear(key)
    expect(key).toHaveValue('dealSize')
  })

  it('asks for the options of a select, along with every other problem', async () => {
    const { user, dialog, add } = await openDialog()
    await user.click(within(dialog).getByLabelText('Type'))
    await user.click(await screen.findByRole('option', { name: 'Select' }))
    await add()

    expect(await within(dialog).findByText('Enter a label.')).toBeInTheDocument()
    expect(within(dialog).getByText('Add at least one option.')).toBeInTheDocument()
  })
})

describe('categories', () => {
  it('renames without touching the slug, and warns before a slug change', async () => {
    api.on('PATCH /blog/categories/c1', {
      id: 'c1',
      name: 'Updates',
      slug: 'updates',
      postCount: 2,
    })
    const { user } = renderApp('/settings/categories')
    await user.click(await screen.findByRole('button', { name: 'Rename News' }))
    const dialog = await screen.findByRole('dialog', { name: 'Rename News' })
    const slug = within(dialog).getByLabelText('Slug')
    expect(slug).toHaveValue('news')
    expect(slug).toHaveAccessibleDescription('Changing the slug breaks URLs that use it.')

    const name = within(dialog).getByLabelText('Name')
    await user.clear(name)
    await user.type(name, 'Updates')
    expect(slug).toHaveValue('news')

    await user.clear(slug)
    await user.click(within(dialog).getByRole('button', { name: 'Rename' }))
    expect(await within(dialog).findByText('Enter a slug.')).toBeInTheDocument()

    await user.type(slug, 'Updates!')
    expect(
      await within(dialog).findByText('Use lowercase letters, numbers, and single hyphens.'),
    ).toBeInTheDocument()
    await user.clear(slug)
    await user.type(slug, 'updates')
    await user.click(within(dialog).getByRole('button', { name: 'Rename' }))

    expect(await screen.findByText('Renamed to Updates')).toBeInTheDocument()
    expect(api.to('PATCH /blog/categories/c1')[0]?.body).toEqual({
      name: 'Updates',
      slug: 'updates',
    })
    expect(await screen.findByRole('link', { name: '2 posts' })).toHaveAttribute(
      'href',
      '/blog?category=updates',
    )
  })

  it('puts a taken slug on the slug', async () => {
    api.on('PATCH /blog/categories/c1', () =>
      json({ message: 'Another category already uses this slug' }, 409),
    )
    const { user } = renderApp('/settings/categories')
    await user.click(await screen.findByRole('button', { name: 'Rename News' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Rename' }))

    await within(dialog).findByText('Another category already uses this slug')
    expect(within(dialog).getByLabelText('Slug')).toBeInvalid()
    expect(within(dialog).getByLabelText('Name')).toBeValid()
  })

  it('does not claim to have added a name that was there already', async () => {
    api.on('POST /blog/categories', { id: 'c1', name: 'News', slug: 'news', postCount: 2 })
    const { user } = renderApp('/settings/categories')
    await user.click(await screen.findByRole('button', { name: 'Add category' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add category' })
    await user.type(within(dialog).getByLabelText('Name'), 'news')
    await user.click(within(dialog).getByRole('button', { name: 'Add' }))

    expect(await within(dialog).findByText('News already exists.')).toBeInTheDocument()
    expect(screen.queryByText('Added News')).not.toBeInTheDocument()
  })

  it('says what deleting does to posts, then moves focus to the Add button', async () => {
    api.on('DELETE /blog/categories/c1', () => new Response(null, { status: 204 }))
    const { user } = renderApp('/settings/categories')
    await user.click(await screen.findByRole('button', { name: 'Delete News' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete News?' })
    expect(dialog).toHaveTextContent('2 posts in it stay on your blog, without a category.')
    await user.click(within(dialog).getByRole('button', { name: 'Delete category' }))

    expect(await screen.findByText('Deleted News')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('row', { name: /News/ })).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Add category' })).toHaveFocus())
  })
})

describe('tags', () => {
  it('has no slug to edit, and shows the link the name makes', async () => {
    const { user } = renderApp('/settings/tags')
    await user.click(await screen.findByRole('button', { name: 'Add tag' }))
    const dialog = await screen.findByRole('dialog', { name: 'Add tag' })
    expect(within(dialog).queryByLabelText('Slug')).not.toBeInTheDocument()
    await user.type(within(dialog).getByLabelText('Name'), 'Café jobs')
    expect(within(dialog).getByLabelText('Name')).toHaveAccessibleDescription(
      'Its link will be cafe-jobs.',
    )
  })

  it('shows a member the list and no way to change it', async () => {
    api.on('GET /workspaces/admission', admittedAs('member'))
    renderApp('/settings/tags')
    expect(await screen.findByRole('row', { name: /Hiring/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Add|Rename|Delete/ })).not.toBeInTheDocument()
    expect(
      screen.getByText('An owner or admin can add, rename and delete tags here.'),
    ).toBeInTheDocument()
  })
})

describe('integration key', () => {
  it('asks before it rotates, then shows the new key', async () => {
    api.on('POST /integration-key/rotate', { key: 'pk_live_2' })
    const { user } = renderApp('/settings/integration-key')
    await user.click(await screen.findByRole('button', { name: 'Rotate key' }))
    const dialog = await screen.findByRole('dialog', { name: 'Rotate the integration key?' })
    expect(api.to('POST /integration-key/rotate')).toHaveLength(0)
    await user.click(within(dialog).getByRole('button', { name: 'Rotate key' }))

    expect(await screen.findByText('Integration key rotated')).toBeInTheDocument()
    expect(await screen.findByText('pk_live_2')).toBeInTheDocument()
  })

  it('makes the first key, and says so when that fails', async () => {
    api.on('GET /integration-key', () => json({ message: 'Integration key not found' }, 404))
    api.on('POST /integration-key/rotate', () => json({}, 500))
    const { user } = renderApp('/settings/integration-key')
    await user.click(await screen.findByRole('button', { name: 'Create a key' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not create the key. Try again.',
    )

    api.on('POST /integration-key/rotate', { key: 'pk_first' })
    await user.click(screen.getByRole('button', { name: 'Create a key' }))
    expect(await screen.findByText('pk_first')).toBeInTheDocument()
    expect(screen.getByText('Integration key created')).toBeInTheDocument()
  })
})

describe('admin API keys', () => {
  const KEY = {
    id: 'k1',
    name: 'Agent',
    keyPrefix: 'pb_abc',
    lastUsedAt: null,
    revokedAt: null,
    createdAt: '2026-10-01T08:00:00.000Z',
  }

  it('shows a new key once and keeps it nowhere else', async () => {
    api.on('POST /api-keys', { ...KEY, key: 'pb_abc_secret' })
    const { user, queryClient } = renderApp('/settings/api-keys')
    await user.click(await screen.findByRole('button', { name: 'Create key' }))
    const dialog = await screen.findByRole('dialog')
    await user.type(within(dialog).getByLabelText('Name'), 'Agent')
    await user.click(within(dialog).getByRole('button', { name: 'Create key' }))
    expect(await screen.findByText('pb_abc_secret')).toBeInTheDocument()

    // Nobody can get it back, so only Done closes the dialog.
    await user.keyboard('{Escape}')
    expect(screen.getByText('pb_abc_secret')).toBeInTheDocument()
    const cached = queryClient
      .getQueryCache()
      .getAll()
      .map((query) => query.state.data)
    expect(JSON.stringify(cached)).toContain('pb_abc')
    expect(JSON.stringify(cached)).not.toContain('pb_abc_secret')

    await user.click(screen.getByRole('button', { name: 'Done' }))
    await waitFor(() => expect(screen.queryByText('pb_abc_secret')).not.toBeInTheDocument())
    const row = screen.getByRole('row', { name: /Agent/ })
    expect(row).toHaveTextContent('Never')
    expect(row).toHaveTextContent('Active')

    await user.click(screen.getByRole('button', { name: 'Create key' }))
    expect(await screen.findByLabelText('Name')).toHaveValue('')
  })

  it('keeps a revoked key in the list', async () => {
    api.on('GET /api-keys', [KEY])
    api.on('DELETE /api-keys/k1', { ...KEY, revokedAt: '2026-10-02T08:00:00.000Z' })
    const { user } = renderApp('/settings/api-keys')
    await user.click(await screen.findByRole('button', { name: 'Revoke Agent' }))
    await user.click(await screen.findByRole('button', { name: 'Revoke key' }))

    expect(await screen.findByText('Revoked Agent')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByRole('row', { name: /Agent/ })).toHaveTextContent('Revoked'),
    )
    expect(screen.queryByRole('button', { name: 'Revoke Agent' })).not.toBeInTheDocument()
  })
})

describe('developers', () => {
  it('fills the prompt and examples with this organization', async () => {
    const { user } = renderApp('/developers')
    expect(await screen.findByText('pk_live_1')).toBeInTheDocument()
    const prompt = screen.getByRole('group', { name: 'Agent prompt' })
    expect(prompt).toHaveTextContent('Organization slug: acme-inc')
    expect(prompt).toHaveTextContent('http://api.test/api/v1/docs/integration.md')

    const write = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(screen.getByRole('button', { name: 'Copy agent prompt' }))
    expect(write).toHaveBeenCalledWith(prompt.textContent)
    expect(await screen.findByText('Agent prompt copied')).toBeInTheDocument()
  })

  it('says so when the browser will not copy', async () => {
    const { user } = renderApp('/developers')
    await screen.findByText('pk_live_1')
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('Denied'))
    await user.click(screen.getByRole('button', { name: 'Copy integration key' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not copy. Select the text and copy it.',
    )
  })

  it('keeps the address and slug when only the key fails', async () => {
    api.on('GET /integration-key', () => json({}, 500))
    renderApp('/developers')
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the integration key')
    expect(screen.getByRole('button', { name: 'Copy API base URL' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy organization slug' })).toBeInTheDocument()
  })
})
