import { createFileRoute } from '@tanstack/react-router'
import { validateLeadsSearch } from '@/features/leads/leads-search'

/** The list and a lead share the list's filters, so going back returns to the same place. */
export const Route = createFileRoute('/_app/leads')({
  validateSearch: validateLeadsSearch,
})
