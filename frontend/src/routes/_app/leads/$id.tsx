import { createFileRoute } from '@tanstack/react-router'
import { LeadDetail } from '@/features/leads/lead-detail'

export const Route = createFileRoute('/_app/leads/$id')({
  staticData: { title: 'Lead' },
  component: LeadDetail,
})
