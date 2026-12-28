import { createFileRoute } from '@tanstack/react-router'
import { requireEditor } from '@/features/auth/guards'
import { ApiKeysSettings } from '@/features/api-keys/api-keys-settings'

export const Route = createFileRoute('/_app/settings/api-keys')({
  staticData: { title: 'Admin API keys' },
  beforeLoad: ({ context }) => requireEditor(context.admitted),
  component: ApiKeysSettings,
})
