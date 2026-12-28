import { createFileRoute } from '@tanstack/react-router'
import { PostEditor } from '@/features/blog/editor/post-editor'

export const Route = createFileRoute('/_app/blog/$id')({
  staticData: { title: 'Post' },
  component: PostEditor,
})
