import { createFileRoute, redirect } from '@tanstack/react-router'

/** An address that matches nothing goes to Leads, where the guards decide the rest. */
export const Route = createFileRoute('/$')({
  beforeLoad: () => {
    throw redirect({ to: '/leads', replace: true })
  },
})
