import { createFileRoute } from '@tanstack/react-router'
import { requireEditor } from '@/features/auth/guards'
import { IntegrationKeySettings } from '@/features/integration-key/integration-key-settings'

export const Route = createFileRoute('/_app/settings/integration-key')({
  staticData: { title: 'Integration key' },
  beforeLoad: ({ context }) => requireEditor(context.admitted),
  component: IntegrationKeySettings,
})
