import { createFileRoute } from '@tanstack/react-router'
import { BlogTermList } from '@/features/blog-terms/blog-term-list'

export const Route = createFileRoute('/_app/settings/tags')({
  staticData: { title: 'Tags' },
  component: () => <BlogTermList kind="tag" />,
})
