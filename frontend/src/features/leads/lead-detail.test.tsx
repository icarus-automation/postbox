import { act, screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { deferred, json, mockApi, type RecordedRequest } from '@/test/api-mock'
import { ADMITTED, FIELDS, LEAD, leadPage, leadWith } from '@/test/fixtures'
import { renderApp } from '@/test/render-app'
import type { Lead } from './leads'

let api: ReturnType<typeof mockApi>

beforeEach(() => {
  api = mockApi({
    'GET /workspaces/admission': ADMITTED,
    'GET /leads': leadPage(),
    'GET /leads/fields': FIELDS,
    'GET /leads/lead-1': LEAD,
  })
})

async function open(lead: Lead = LEAD) {
  api.on('GET /leads/lead-1', lead)
  const app = renderApp('/leads/lead-1')
  await screen.findByRole('heading', { level: 1 })
  return app
}

const details = () => screen.getByRole('complementary', { name: 'Details' })
const terms = () =>
  within(details())
    .getAllByRole('term')
    .map((term) => term.textContent)

async function pick(user: UserEvent, control: string, option: string) {
  await user.click(screen.getByRole('combobox', { name: control }))
  await user.click(await screen.findByRole('option', { name: option }))
}

describe('reading a lead', () => {
  it('shows who it is, its passages in order, and the rest as details', async () => {
    await open()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Dana Reyes')
    expect(screen.getByText('Channel:')).toBeInTheDocument()

    const headings = screen.getAllByRole('heading', { level: 2 }).map((node) => node.textContent)
    expect(headings).toEqual(['What they said', 'Why this is a lead', 'Details'])
    expect(terms()).toEqual([
      'Product',
      'Source',
      'Received',
      'Email',
      'Phone',
      'Deal size',
      'Tier',
      'Follow up',
    ])
    expect(details()).toHaveTextContent('1,200')
    expect(details()).toHaveTextContent('Gold (retired)')
    // A bare date is that day everywhere, and not midnight UTC.
    expect(details()).toHaveTextContent('Oct 1, 2026')
    expect(details()).toHaveTextContent('Sep 13, 2026, 16:40')
    expect(screen.getByRole('link', { name: /^Open source/ })).toHaveAccessibleName(
      'Open source (facebook.com, opens in a new tab)',
    )
  })

  it('hides empty fields until someone asks for them', async () => {
    const { user } = await open(leadWith({ dealSize: null, tier: null, followUp: '' }))
    expect(details()).toHaveTextContent('3 fields are empty.')
    expect(terms()).not.toContain('Deal size')
    expect(details()).not.toHaveTextContent('Not set')

    await user.click(screen.getByRole('button', { name: 'Show empty fields' }))
    expect(terms()).toEqual(expect.arrayContaining(['Deal size', 'Tier', 'Follow up']))
    expect(within(details()).getAllByText('Not set')).toHaveLength(3)

    await user.click(screen.getByRole('button', { name: 'Hide empty fields' }))
    expect(terms()).not.toContain('Deal size')
  })

  it('leaves the reason off a form lead, which can never have one', async () => {
    await open(leadWith({ whyLead: null }, { channel: 'form' }))
    expect(screen.queryByText('Why this is a lead')).not.toBeInTheDocument()
    expect(details()).not.toHaveTextContent('empty')
  })

  it('lists what the person sent later', async () => {
    await open(
      leadWith(
        {},
        {
          nowInbound: true,
          submissions: [
            {
              id: 'sub-1',
              channel: 'form',
              values: { candidate: 'Dana', signal: 'Still looking.' },
              createdAt: '2026-10-02T09:05:00.000Z',
            },
          ],
        },
      ),
    )
    const section = screen.getByRole('region', { name: 'Later submissions' })
    expect(section).toHaveTextContent('Oct 2, 2026, 09:05')
    expect(section).toHaveTextContent('Channel: Form')
    expect(section).toHaveTextContent('Still looking.')
    expect(screen.getByText('Now inbound')).toBeInTheDocument()
  })

  it('says when there is no such lead', async () => {
    api.on('GET /leads/lead-1', () => json({ message: 'Lead not found' }, 404))
    renderApp('/leads/lead-1')
    expect(await screen.findByRole('heading', { name: 'Lead not found' })).toBeInTheDocument()
  })

  it('shows why it did not load, and tries again', async () => {
    api.on('GET /leads/lead-1', () => json({ message: 'Database is down' }, 500))
    const { user } = renderApp('/leads/lead-1')
    expect(await screen.findByRole('alert')).toHaveTextContent('Database is down')

    api.on('GET /leads/lead-1', LEAD)
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Dana Reyes' })).toBeInTheDocument()
  })
})

describe('the status', () => {
  const statusOf = ({ body }: RecordedRequest) => (body as { status: string }).status
  const saves = () => api.to('PATCH /leads/lead-1/status').map(statusOf)

  it('shows the pick at once and saves it', async () => {
    const reply = deferred<Response>()
    api.on('PATCH /leads/lead-1/status', () => reply.promise)
    const { user } = await open()

    await pick(user, 'Status', 'Contacted')
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Contacted')
    expect(saves()).toEqual(['contacted'])
    reply.resolve(json(leadWith({ status: 'contacted' })))
    expect(await screen.findByText('Status saved')).toBeInTheDocument()
  })

  it('goes back to the last saved status when a save fails', async () => {
    api.on('PATCH /leads/lead-1/status', () => json({}, 500))
    const { user } = await open()
    await pick(user, 'Status', 'Qualified')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Status not saved')
    expect(alert).toHaveTextContent('Could not save status. Try again.')
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('New')
  })

  it('saves one pick at a time and ends on the last one', async () => {
    const first = deferred<Response>()
    api.on('PATCH /leads/lead-1/status', () => first.promise)
    const { user } = await open()
    await pick(user, 'Status', 'Contacted')
    await pick(user, 'Status', 'Qualified')
    expect(saves()).toEqual(['contacted'])

    api.on('PATCH /leads/lead-1/status', leadWith({ status: 'qualified' }))
    first.resolve(json(leadWith({ status: 'contacted' })))
    await waitFor(() => expect(saves()).toEqual(['contacted', 'qualified']))
    await screen.findByText('Status saved')
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Qualified')
  })

  it('reads the list again afterwards, because the lead may have left it', async () => {
    api.on('PATCH /leads/lead-1/status', leadWith({ status: 'contacted' }))
    const { user } = renderApp('/leads?status=new')
    await user.click(await screen.findByRole('link', { name: 'Dana Reyes' }))
    await screen.findByRole('heading', { name: 'Dana Reyes' })
    await pick(user, 'Status', 'Contacted')
    await screen.findByText('Status saved')

    api.on('GET /leads', leadPage([]))
    await user.click(screen.getByRole('link', { name: 'Back to leads' }))
    expect(screen.queryByRole('link', { name: 'Dana Reyes' })).not.toBeInTheDocument()
    expect(await screen.findByText('No leads with this status')).toBeInTheDocument()
  })
})

describe('archiving', () => {
  it('asks first, then offers to restore with focus on the button that does it', async () => {
    api.on('PATCH /leads/lead-1/archive', ({ body }: RecordedRequest) =>
      json({ ...LEAD, ...(body as Partial<Lead>) }),
    )
    const { user } = await open()
    await user.click(screen.getByRole('button', { name: 'Archive' }))
    const dialog = await screen.findByRole('dialog', { name: 'Archive this lead?' })
    expect(api.to('PATCH /leads/lead-1/archive')).toHaveLength(0)
    await user.click(within(dialog).getByRole('button', { name: 'Archive lead' }))

    expect(await screen.findByText('This lead is archived.')).toBeInTheDocument()
    expect(api.to('PATCH /leads/lead-1/archive')[0]?.body).toEqual({ isArchived: true })
    const restore = screen.getByRole('button', { name: 'Restore' })
    await waitFor(() => expect(restore).toHaveFocus())

    await user.click(restore)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Archive' })).toHaveFocus())
    expect(screen.queryByText('This lead is archived.')).not.toBeInTheDocument()
  })

  it('says when it did not work', async () => {
    api.on('PATCH /leads/lead-1/archive', () => json({}, 500))
    const { user } = await open()
    await user.click(screen.getByRole('button', { name: 'Archive' }))
    await user.click(await screen.findByRole('button', { name: 'Archive lead' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Could not archive this lead. Try again.')
    expect(screen.getByRole('button', { name: 'Archive' })).toBeEnabled()
  })
})

describe('editing details', () => {
  const saves = () => api.to('PATCH /leads/lead-1')

  async function edit(lead: Lead = LEAD) {
    const app = await open(lead)
    await app.user.click(screen.getByRole('button', { name: 'Edit' }))
    const form = await screen.findByRole('form', { name: 'Edit details' })
    return {
      ...app,
      form,
      save: () => app.user.click(within(form).getByRole('button', { name: 'Save changes' })),
    }
  }

  it('offers every field a person may write, the empty ones too', async () => {
    const { form } = await edit(leadWith({ dealSize: null }))
    expect(within(form).getByLabelText('Contact (required)')).toHaveFocus()
    expect(within(form).getByLabelText('Deal size')).toHaveValue('')
    expect(within(form).queryByLabelText('Status')).not.toBeInTheDocument()
    expect(within(form).queryByLabelText('Received')).not.toBeInTheDocument()
    // An agent lead must keep its reason.
    expect(within(form).getByLabelText('Why this is a lead (required)')).toBeInTheDocument()
  })

  it('sends only what changed, in the types the API stores', async () => {
    api.on('PATCH /leads/lead-1', leadWith({ dealSize: 99.5, phone: null, tier: 'Silver' }))
    const { user, form, save } = await edit()
    const size = within(form).getByLabelText('Deal size')
    await user.clear(size)
    await user.type(size, '99.5')
    await user.clear(within(form).getByLabelText('Phone'))
    await pick(user, 'Tier', 'Silver')
    await save()

    expect(await screen.findByText('Changes saved')).toBeInTheDocument()
    expect(saves()[0]?.body).toEqual({ values: { dealSize: 99.5, phone: null, tier: 'Silver' } })
    expect(details()).toHaveTextContent('99.5')
    expect(screen.getByRole('button', { name: 'Edit' })).toHaveFocus()
  })

  it('reads and saves an email and a yes/no field of the organization', async () => {
    const custom = { options: [], isRequired: false, isReadOnly: false, isSystem: false }
    api.on('GET /leads/fields', [
      ...FIELDS,
      { ...custom, id: 'f1', key: 'billing', label: 'Billing', type: 'email', position: 20 },
      { ...custom, id: 'f2', key: 'isPartner', label: 'Partner', type: 'boolean', position: 21 },
    ])
    api.on('PATCH /leads/lead-1', leadWith({ billing: 'pay@example.com', isPartner: false }))
    const { user, form, save } = await edit(leadWith({ billing: null, isPartner: true }))

    await user.type(within(form).getByLabelText('Billing'), 'pay@')
    await save()
    expect(await within(form).findByText(/^Enter an email address/)).toBeInTheDocument()
    await user.type(within(form).getByLabelText('Billing'), 'example.com')
    expect(within(form).getByLabelText('Partner')).toHaveTextContent('Yes')
    await pick(user, 'Partner', 'No')
    await save()

    expect(await screen.findByText('Changes saved')).toBeInTheDocument()
    expect(saves()[0]?.body).toEqual({ values: { billing: 'pay@example.com', isPartner: false } })
    expect(details()).toHaveTextContent('Billingpay@example.com')
    expect(details()).toHaveTextContent('PartnerNo')
  })

  it('makes no request when nothing changed', async () => {
    const { save } = await edit()
    await save()
    expect(await screen.findByText('No changes')).toBeInTheDocument()
    expect(saves()).toHaveLength(0)
  })

  it.each([
    ['Contact (required)', '', 'Contact is required.'],
    ['Source (required)', 'facebook.com', 'Enter a link that starts with http:// or https://.'],
    ['Deal size', 'about 5', 'Enter a number, such as 1200 or 99.5.'],
  ])('refuses %s set to "%s"', async (label, value, message) => {
    const { user, form, save } = await edit()
    const input = within(form).getByLabelText(label)
    await user.clear(input)
    if (value) await user.type(input, value)
    await save()

    expect(await within(form).findByText(message)).toBeInTheDocument()
    expect(input).toHaveFocus()
    expect(saves()).toHaveLength(0)
  })

  it('does not demand a required value the lead never had', async () => {
    api.on('PATCH /leads/lead-1', leadWith({ product: null, phone: '1' }))
    const { user, form, save } = await edit(leadWith({ product: null, phone: null }))
    await user.type(within(form).getByLabelText('Phone'), '1')
    await save()
    await screen.findByText('Changes saved')
    expect(saves()[0]?.body).toEqual({ values: { phone: '1' } })
  })

  it('explains a retired option and does not offer it', async () => {
    const { user, form } = await edit()
    expect(
      within(form).getByText('Gold is no longer an option. Choose another to replace it.'),
    ).toBeInTheDocument()
    await user.click(within(form).getByLabelText('Tier'))
    const retired = await screen.findByRole('option', { name: 'Gold (retired)' })
    expect(retired).toHaveAttribute('aria-disabled', 'true')
  })

  it('names fields the way people do when the API refuses a value', async () => {
    api.on('PATCH /leads/lead-1', () =>
      json({ message: ['values.dealSize must be less than 1000'] }, 400),
    )
    const { user, form, save } = await edit()
    await user.type(within(form).getByLabelText('Deal size'), '0')
    await save()
    expect(await screen.findByRole('alert')).toHaveTextContent('Deal size must be less than 1000')
    expect(form).toBeInTheDocument()
  })

  it('does not undo a status saved while the values were on their way', async () => {
    const values = deferred<Response>()
    const status = deferred<Response>()
    api.on('PATCH /leads/lead-1', () => values.promise)
    api.on('PATCH /leads/lead-1/status', () => status.promise)
    const { user } = await open()
    await pick(user, 'Status', 'Contacted')
    await user.click(screen.getByRole('button', { name: 'Edit' }))
    await user.type(await screen.findByLabelText('Phone'), '9')
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    // The API read the lead for the values before it stored the status.
    await act(async () => {
      status.resolve(json(leadWith({ status: 'contacted' })))
      await status.promise
    })
    values.resolve(json(leadWith({ status: 'new', phone: '+63 917 123 45679' })))

    await screen.findByText('Changes saved')
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Contacted')
    expect(details()).toHaveTextContent('+63 917 123 45679')
  })
})
