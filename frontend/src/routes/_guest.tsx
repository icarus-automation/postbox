import { createFileRoute } from '@tanstack/react-router'
import { requireGuest } from '@/features/auth/guards'

/** Screens for signed-out visitors only. */
export const Route = createFileRoute('/_guest')({
  beforeLoad: ({ context }) => requireGuest(context.queryClient),
})
