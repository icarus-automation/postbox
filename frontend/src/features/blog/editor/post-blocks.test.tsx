import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { json, type RecordedRequest } from '@/test/api-mock'
import { PHOTO, POST } from '@/test/fixtures'
import {
  blocks,
  button,
  editorOf,
  mockPostApi,
  openPost,
  textBox,
  title,
  writeAtEnd,
} from '@/test/post-editor'
import type { MediaRef, SavePostBody } from '../posts'

let api: ReturnType<typeof mockPostApi>

beforeEach(() => {
  api = mockPostApi()
})

const lastBody = (route: string) => api.to(route).at(-1)?.body as SavePostBody

describe('blocks', () => {
  it('go in between others, and undo with Ctrl+Z', async () => {
    const { user } = await openPost()
    await user.click(button('Insert a block before Heading, block 2 of 5'))
    await user.click(await screen.findByRole('menuitem', { name: 'Divider' }))
    expect(blocks()).toEqual(['Text', 'Divider', 'Heading', 'Image', 'Image and text', 'Divider'])

    await user.keyboard('{Control>}z{/Control}')
    expect(blocks()).toEqual(['Text', 'Heading', 'Image', 'Image and text', 'Divider'])
    await user.keyboard('{Control>}y{/Control}')
    expect(blocks()).toHaveLength(6)
  })

  it('go at the end, and take focus', async () => {
    const { user } = await openPost()
    await user.click(button('Add a block'))
    await user.click(await screen.findByRole('menuitem', { name: 'Heading' }))
    expect(blocks().at(-1)).toBe('Heading')
    const inputs = screen.getAllByRole('textbox', { name: 'Heading' })
    await waitFor(() => expect(inputs.at(-1)).toHaveFocus())
  })

  it('move and come off, and each step undoes', async () => {
    const { user } = await openPost()
    await user.click(button('Move Text, block 1 of 5 down'))
    expect(blocks()).toEqual(['Heading', 'Text', 'Image', 'Image and text', 'Divider'])
    await user.click(button('Remove Image, block 3 of 5'))
    expect(blocks()).toEqual(['Heading', 'Text', 'Image and text', 'Divider'])

    await user.click(button('Undo'))
    await user.click(button('Undo'))
    expect(blocks()).toEqual(['Text', 'Heading', 'Image', 'Image and text', 'Divider'])
    expect(button('Undo')).toBeDisabled()
    await user.click(button('Redo'))
    expect(blocks()[0]).toBe('Heading')
  })

  it('stop at 100', async () => {
    const dividers = Array.from({ length: 100 }, (_, n) => ({ id: `d${n}`, kind: 'divider' }))
    api.on('GET /blog/posts/post-1', { ...POST, blocks: dividers })
    await openPost()
    expect(screen.getByText('A post can have at most 100 sections.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Insert a block|Add a block/ })).toBeNull()
  })
})

describe('text', () => {
  it('undoes with Ctrl+Z and comes back with Ctrl+Y or Ctrl+Shift+Z', async () => {
    const { user } = await openPost()
    writeAtEnd(' Then grow.')
    expect(textBox()).toHaveTextContent('Start small. Then grow.')
    act(() => textBox().focus())

    await user.keyboard('{Control>}z{/Control}')
    expect(textBox()).toHaveTextContent(/^Start small\.$/)
    await user.keyboard('{Control>}y{/Control}')
    expect(textBox()).toHaveTextContent('Start small. Then grow.')
    await user.keyboard('{Control>}z{/Control}')
    await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}')
    expect(textBox()).toHaveTextContent('Start small. Then grow.')
  })

  it('shares one history with the blocks around it', async () => {
    const { user } = await openPost()
    writeAtEnd(' Then grow.')
    await user.click(button('Move Text, block 1 of 5 down'))
    act(() => textBox().focus())

    await user.keyboard('{Control>}z{/Control}')
    expect(blocks()[0]).toBe('Text')
    expect(textBox()).toHaveTextContent('Start small. Then grow.')
    act(() => textBox().focus())
    await user.keyboard('{Control>}z{/Control}')
    expect(textBox()).toHaveTextContent(/^Start small\.$/)
  })

  it('keeps links from the API through a save', async () => {
    const mark = { type: 'link', href: 'https://example.com' }
    const content = [{ type: 'paragraph', content: [{ type: 'text', text: 'here', marks: [mark] }] }]
    api.on('GET /blog/posts/post-1', {
      ...POST,
      blocks: [{ id: 'b', kind: 'rich_text', doc: { type: 'doc', content }, html: '' }],
    })
    const { user } = await openPost()
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument()
    writeAtEnd(' and there')
    await user.click(button('Save draft'))
    await waitFor(() => expect(api.to('PUT /blog/posts/post-1')).toHaveLength(1))
    expect(JSON.stringify(lastBody('PUT /blog/posts/post-1').blocks)).toContain(
      '"attrs":{"href":"https://example.com"}',
    )
  })

  it('takes only web addresses as links', async () => {
    const { user } = await openPost()
    act(() => {
      editorOf(textBox()).commands.selectAll()
    })
    await user.click(screen.getAllByRole('button', { name: 'Link' })[0] as HTMLElement)
    await user.type(screen.getByRole('textbox', { name: 'Web address' }), 'mailto:a@b.co{Enter}')
    expect(screen.getByText('Use a web address, like https://example.com.')).toBeInTheDocument()
    await user.clear(screen.getByRole('textbox', { name: 'Web address' }))
    await user.type(screen.getByRole('textbox', { name: 'Web address' }), 'example.com{Enter}')
    await waitFor(() =>
      expect(within(textBox()).getByRole('link')).toHaveAttribute('href', 'https://example.com/'),
    )
  })

  it('with headings in it stays whole until it is split', async () => {
    const content = [
      { type: 'heading', level: 2, content: [{ type: 'text', text: 'Inside' }] },
      { type: 'paragraph', content: [{ type: 'text', text: 'After' }] },
    ]
    api.on('GET /blog/posts/post-1', {
      ...POST,
      blocks: [{ id: 'b', kind: 'rich_text', doc: { type: 'doc', content }, html: '' }],
    })
    const { user } = await openPost()
    expect(screen.getByRole('heading', { name: 'Inside' })).toBeInTheDocument()
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument()

    await user.click(button('Split into blocks'))
    expect(blocks()).toEqual(['Heading', 'Text'])
    expect(textBox()).toHaveTextContent('After')
    await user.click(button('Undo'))
    expect(blocks()).toEqual(['Text'])
  })
})

describe('a heading', () => {
  it('keeps the anchor the API made when its text changes', async () => {
    const { user } = await openPost()
    const input = screen.getAllByRole('textbox', { name: 'Heading' })[0] as HTMLElement
    await user.clear(input)
    await user.type(input, 'Good habits')
    await user.click(button('Save draft'))
    await waitFor(() => expect(api.to('PUT /blog/posts/post-1')).toHaveLength(1))
    expect(lastBody('PUT /blog/posts/post-1').blocks[1]).toEqual({
      id: 'block-heading',
      kind: 'heading',
      level: 2,
      text: 'Good habits',
      anchor: 'tips--tricks',
    })
  })

  it('shows what the API says about its anchor', async () => {
    api.on('PUT /blog/posts/post-1', () => json({ message: 'Heading anchor is invalid' }, 400))
    const { user } = await openPost()
    await user.click(button('Advanced'))
    const anchor = screen.getByRole('textbox', { name: 'Anchor' })
    await user.clear(anchor)
    await user.type(anchor, 'tricks')
    await user.click(button('Save draft'))
    await waitFor(() => expect(anchor).toBeInvalid())
    expect(anchor).toHaveAccessibleDescription(/Heading anchor is invalid/)
    await user.type(anchor, '-2')
    expect(anchor).toBeValid()
  })
})

describe('images', () => {
  const file = (name: string, type = 'image/png') => new File(['bytes'], name, { type })
  let uploads = 0

  beforeEach(() => {
    uploads = 0
    api.on('POST /media/uploads', () => {
      uploads += 1
      return json({
        uploadUrl: 'https://storage.test/bucket/key?signature=1',
        storageKey: `key-${uploads}`,
        headers: { 'Content-Type': 'image/png' },
      })
    })
    api.on('PUT https://storage.test/bucket/key', () => new Response(null, { status: 200 }))
    api.on('POST /media/confirm', ({ body }: RecordedRequest) => {
      const { storageKey, alt } = body as { storageKey: string; alt: string }
      const media: MediaRef = {
        id: `media-${storageKey}`,
        url: `https://media.test/${storageKey}.png`,
        alt,
        contentType: 'image/png',
      }
      return json(media)
    })
  })

  const cover = () => screen.getByLabelText('Upload cover image')
  const coverAlt = () =>
    within(screen.getByRole('complementary', { name: 'Post settings' })).getByRole('textbox', {
      name: /Alt text/,
    })

  it('upload in three steps, named after the file until someone describes them', async () => {
    const { user } = await openPost()
    await user.upload(cover(), file('two-baristas_at work.png'))
    await waitFor(() => expect(coverAlt()).toHaveValue('two baristas at work'))

    expect(api.to('POST /media/uploads')[0]?.body).toEqual({ contentType: 'image/png', byteSize: 5 })
    const [put] = api.to('PUT https://storage.test/bucket/key')
    expect(put?.credentials).toBe('omit')
    expect(put?.headers.get('Content-Type')).toBe('image/png')
    expect(api.to('POST /media/confirm')[0]?.body).toEqual({
      storageKey: 'key-1',
      alt: 'two baristas at work',
    })
  })

  it.each([
    ['____.png', 'Image'],
    ['IMG_2041.PNG', 'IMG 2041'],
    ['menu.final.v2.png', 'menu final v2'],
  ])('call %s "%s"', async (name, alt) => {
    const { user } = await openPost()
    await user.upload(cover(), file(name))
    await waitFor(() => expect(coverAlt()).toHaveValue(alt))
  })

  it('keep an alt text edit through a save, by storing the picture with it', async () => {
    const { user } = await openPost()
    await user.upload(cover(), file('counter.png'))
    await waitFor(() => expect(coverAlt()).toHaveValue('counter'))
    await user.clear(coverAlt())
    await user.type(coverAlt(), 'The new counter')
    // Nothing goes out while someone types.
    expect(api.to('POST /media/confirm')).toHaveLength(1)

    await user.click(button('Save draft'))
    await waitFor(() => expect(api.to('PUT /blog/posts/post-1')).toHaveLength(1))
    expect(api.to('POST /media/confirm')[1]?.body).toEqual({
      storageKey: 'key-2',
      alt: 'The new counter',
    })
    expect(lastBody('PUT /blog/posts/post-1').coverImageId).toBe('media-key-2')
  })

  it('read an older picture back to store it with new alt text', async () => {
    api.on(`GET ${PHOTO.url}`, () => new Response('old bytes'))
    const { user } = await openPost()
    const alt = screen.getByRole('textbox', { name: /Alt text/ })
    expect(alt).toHaveValue('A cafe counter')
    await user.type(alt, ' at noon')
    await user.click(button('Save draft'))
    await waitFor(() => expect(api.to('PUT /blog/posts/post-1')).toHaveLength(1))

    expect(api.to(`GET ${PHOTO.url}`)[0]?.credentials).toBe('omit')
    expect(api.to('POST /media/uploads')[0]?.body).toEqual({ contentType: 'image/jpeg', byteSize: 9 })
    expect(lastBody('PUT /blog/posts/post-1').blocks[2]).toMatchObject({
      image: { media: { id: 'media-key-1', alt: 'A cafe counter at noon' } },
    })
    await waitFor(() => expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument())
    expect(screen.getByRole('textbox', { name: /Alt text/ })).toHaveValue('A cafe counter at noon')
  })

  it('save the rest of the post when the alt text cannot be stored, and say so', async () => {
    const { user } = await openPost()
    await user.type(title(), '!')
    await user.type(screen.getByRole('textbox', { name: /Alt text/ }), ' at noon')
    await user.click(button('Save draft'))

    expect(await screen.findByRole('alert')).toHaveTextContent('Alt text not saved')
    expect(lastBody('PUT /blog/posts/post-1')).toMatchObject({ title: 'Choosing a POS!' })
    expect(screen.getByRole('textbox', { name: /Alt text/ })).toHaveValue('A cafe counter at noon')
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument()

    // Choosing the file again takes the typed words along.
    await user.upload(screen.getByLabelText('Replace image'), file('counter.png'))
    await waitFor(() => expect(api.to('POST /media/confirm')).toHaveLength(1))
    expect(api.to('POST /media/confirm')[0]?.body).toMatchObject({ alt: 'A cafe counter at noon' })
  })

  it('refuse other files and big ones', async () => {
    await openPost()
    fireEvent.change(cover(), { target: { files: [file('a.svg', 'image/svg+xml')] } })
    expect(await screen.findByText('Use a JPEG, PNG, WebP, or GIF.')).toBeInTheDocument()
    const big = file('big.png')
    Object.defineProperty(big, 'size', { value: 5_000_001 })
    fireEvent.change(cover(), { target: { files: [big] } })
    expect(await screen.findByText('Use an image under 5 MB.')).toBeInTheDocument()
    expect(api.to('POST /media/uploads')).toHaveLength(0)
  })
})

describe('category and tags', () => {
  it('pick, replace, add and remove', async () => {
    api.on('POST /blog/tags', { id: 'tag-new', name: 'Bar', slug: 'bar', postCount: 0 })
    const { user } = await openPost()

    await user.click(screen.getByRole('combobox', { name: 'Category' }))
    await user.click(await screen.findByRole('option', { name: 'News' }))
    expect(button('Remove News')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove Guides' })).not.toBeInTheDocument()

    await user.type(screen.getByRole('combobox', { name: 'Tags' }), 'Bar{Enter}')
    expect(await screen.findByRole('button', { name: 'Remove Bar' })).toBeInTheDocument()
    expect(api.to('POST /blog/tags')[0]?.body).toEqual({ name: 'Bar' })

    await user.click(screen.getByRole('combobox', { name: 'Tags' }))
    // While the list is open, it hides the rest of the page from screen readers.
    await user.keyboard('{Backspace}{Escape}')
    expect(screen.queryByRole('button', { name: 'Remove Bar' })).not.toBeInTheDocument()

    await user.click(button('Save draft'))
    await waitFor(() => expect(api.to('PUT /blog/posts/post-1')).toHaveLength(1))
    expect(lastBody('PUT /blog/posts/post-1')).toMatchObject({
      categoryId: 'cat-news',
      tagIds: ['tag-pos'],
    })
  })

  it('come off with Enter only after the arrows move to them', async () => {
    const { user } = await openPost()
    const tags = screen.getByRole('combobox', { name: 'Tags' })
    await user.click(tags)
    await screen.findByRole('option', { name: 'POS' })
    await user.keyboard('{Enter}')
    await user.type(tags, 'pos{Enter}')
    expect(button('Remove POS')).toBeInTheDocument()

    await user.click(tags)
    await screen.findByRole('option', { name: 'POS' })
    await user.keyboard('{ArrowUp}{ArrowDown}{Enter}')
    expect(screen.queryByRole('button', { name: 'Remove POS' })).not.toBeInTheDocument()
  })

  it('stay on the post when Escape is pressed in a closed list', async () => {
    const { user } = await openPost()
    await user.click(screen.getByRole('combobox', { name: 'Tags' }))
    await user.keyboard('{Escape}{Escape}{Escape}')
    expect(button('Remove POS')).toBeInTheDocument()
  })

  it('come up without their accents, and wait for a word typed with an input method', async () => {
    const { user } = await openPost()
    const tags = screen.getByRole('combobox', { name: 'Tags' })
    await user.type(tags, 'café')
    expect(await screen.findByRole('option', { name: 'Cafe' })).toBeInTheDocument()

    fireEvent.keyDown(tags, { key: 'Enter', keyCode: 229, isComposing: true })
    expect(tags).toHaveValue('café')
    await user.keyboard('{Enter}')
    expect(await screen.findByRole('button', { name: 'Remove Cafe' })).toBeInTheDocument()
  })
})

describe('preview', () => {
  it('shows the unsaved post and comes back to it', async () => {
    const { user } = await openPost()
    await user.type(title(), '!')
    writeAtEnd(' Then grow.')
    await user.click(button('Preview'))
    const preview = screen.getByRole('article', { name: 'Preview' })
    expect(within(preview).getByRole('heading', { level: 1 })).toHaveTextContent('Choosing a POS!')
    expect(preview).toHaveTextContent('Start small. Then grow.')
    expect(within(preview).getByRole('img', { name: 'A cafe counter' })).toBeInTheDocument()

    await user.click(button('Back to editing'))
    expect(title()).toHaveValue('Choosing a POS!')
    expect(textBox()).toHaveTextContent('Start small. Then grow.')
  })
})
