import { createFileRoute } from '@tanstack/react-router'
import { requireEditor } from '@/features/auth/guards'
import { Developers } from '@/features/developers/developers'

export const Route = createFileRoute('/_app/developers')({
  staticData: { title: 'Developers' },
  beforeLoad: ({ context }) => requireEditor(context.admitted),
  component: Developers,
})
