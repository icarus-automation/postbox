import { createFileRoute } from '@tanstack/react-router'
import { requireAdmitted } from '@/features/auth/guards'
import { AppShell } from '@/features/shell/app-shell'

/** Every screen behind sign-in, inside the header and sidebar. */
export const Route = createFileRoute('/_app')({
  beforeLoad: async ({ context, location }) => ({
    admitted: await requireAdmitted(context.queryClient, location.href),
  }),
  component: AppShell,
})
