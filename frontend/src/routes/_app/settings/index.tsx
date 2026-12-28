import { createFileRoute } from '@tanstack/react-router'
import { SettingsHome } from '@/features/settings/settings-home'

export const Route = createFileRoute('/_app/settings/')({
  staticData: { title: 'Settings' },
  component: SettingsHome,
})
