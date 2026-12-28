import { createFileRoute } from '@tanstack/react-router'
import { validateBlogSearch } from '@/features/blog/posts-search'

/** The list and a post share the list's filters, so going back returns to the same place. */
export const Route = createFileRoute('/_app/blog')({
  validateSearch: validateBlogSearch,
})
