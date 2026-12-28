import { createFileRoute } from '@tanstack/react-router'
import { LeadList } from '@/features/leads/lead-list'

export const Route = createFileRoute('/_app/leads/')({
  staticData: { title: 'Leads' },
  component: LeadList,
})
