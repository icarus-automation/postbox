import { createFileRoute } from '@tanstack/react-router'
import { PostList } from '@/features/blog/post-list'

export const Route = createFileRoute('/_app/blog/')({
  staticData: { title: 'Blog' },
  component: PostList,
})
