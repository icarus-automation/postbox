import type { Editor } from '@tiptap/core'
import { act, screen, within } from '@testing-library/react'
import type { EditorPost, SavePostBody } from '@/features/blog/posts'
import { json, mockApi, type RecordedRequest } from './api-mock'
import { ADMITTED, CATEGORIES, POST, postPage, TAGS } from './fixtures'
import { renderApp } from './render-app'

/** Answers a save the way the API does: the same post, with its slug and anchors made. */
export function savedPost(request: RecordedRequest, rest: Partial<EditorPost> = {}): Response {
  const body = request.body as SavePostBody
  return json({
    ...POST,
    title: body.title,
    slug: body.slug ?? body.title.toLowerCase().replaceAll(' ', '-'),
    hasCustomSlug: body.slug !== null,
    excerpt: body.excerpt,
    metaTitle: body.metaTitle,
    metaDescription: body.metaDescription,
    category: CATEGORIES.find((term) => term.id === body.categoryId) ?? null,
    tags: TAGS.filter((term) => body.tagIds.includes(term.id)),
    blocks: body.blocks.map((block) =>
      block.kind === 'heading' && !block.anchor
        ? { ...block, anchor: block.text.toLowerCase().replaceAll(' ', '-') }
        : block,
    ),
    updatedAt: '2026-10-02T10:00:00.000Z',
    ...rest,
  })
}

/** An API with one post to edit, and the list it came from. */
export function mockPostApi() {
  return mockApi({
    'GET /workspaces/admission': ADMITTED,
    'GET /blog/posts': postPage(),
    'GET /blog/posts/post-1': POST,
    'PUT /blog/posts/post-1': (request: RecordedRequest) => savedPost(request),
    'POST /blog/posts': (request: RecordedRequest) => savedPost(request, { id: 'post-9' }),
    'GET /blog/categories': CATEGORIES,
    'GET /blog/tags': TAGS,
  })
}

export const title = () => screen.getByRole('textbox', { name: 'Title' })
export const slug = () => screen.getByRole('textbox', { name: 'Slug' })
export const button = (name: string | RegExp) => screen.getByRole('button', { name })
export const blocks = () =>
  within(screen.getByRole('region', { name: 'Blocks' }))
    .getAllByRole('group', { name: /, block \d+ of/ })
    .map((block) => block.getAttribute('aria-label')?.split(',')[0])
export const textBox = (name = 'Text') => screen.getByRole('textbox', { name })
/** jsdom cannot type into a contenteditable, so the text goes through the editor's commands. */
export const editorOf = (box: HTMLElement) => (box as HTMLElement & { editor: Editor }).editor
export const writeAtEnd = (text: string, box = textBox()) =>
  act(() => {
    const editor = editorOf(box)
    editor.commands.setTextSelection(editor.state.doc.content.size)
    editor.commands.insertContent(text)
  })

export async function openPost(url = '/blog/post-1') {
  const app = renderApp(url)
  await screen.findByRole('textbox', { name: 'Title' })
  return app
}
