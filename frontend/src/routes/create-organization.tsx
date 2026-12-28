import { createFileRoute } from '@tanstack/react-router'
import { requireOnboarding } from '@/features/auth/guards'
import { CreateOrganization } from '@/features/workspace/create-organization'

export const Route = createFileRoute('/create-organization')({
  staticData: { title: 'Create organization' },
  beforeLoad: async ({ context }) => ({
    onboarding: await requireOnboarding(context.queryClient),
  }),
  component: CreateOrganization,
})
