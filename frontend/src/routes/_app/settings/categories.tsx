import { createFileRoute } from '@tanstack/react-router'
import { BlogTermList } from '@/features/blog-terms/blog-term-list'

export const Route = createFileRoute('/_app/settings/categories')({
  staticData: { title: 'Categories' },
  component: () => <BlogTermList kind="category" />,
})
