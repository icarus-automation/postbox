import { createFileRoute } from '@tanstack/react-router'
import { requireEditor } from '@/features/auth/guards'
import { CollectionSettings } from '@/features/collections/settings/collection-settings'

export const Route = createFileRoute('/_app/settings/collections/$key')({
  staticData: { title: 'Collection settings' },
  beforeLoad: ({ context }) => requireEditor(context.admitted),
  component: CollectionSettings,
})
