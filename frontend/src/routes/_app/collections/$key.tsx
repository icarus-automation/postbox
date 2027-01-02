import { createFileRoute } from '@tanstack/react-router'
import { CollectionPage } from '@/features/collections/collection-page'
import { validatePublicationSearch } from '@/features/publishing/publication'

export const Route = createFileRoute('/_app/collections/$key')({
  staticData: { title: 'Collection' },
  validateSearch: validatePublicationSearch,
  component: CollectionPage,
})
