import { createFileRoute } from '@tanstack/react-router'
import { requireEditor } from '@/features/auth/guards'
import { CollectionList } from '@/features/collections/settings/collection-list'

export const Route = createFileRoute('/_app/settings/collections/')({
  staticData: { title: 'Collections' },
  beforeLoad: ({ context }) => requireEditor(context.admitted),
  component: CollectionList,
})
