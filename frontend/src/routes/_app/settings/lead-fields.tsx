import { createFileRoute } from '@tanstack/react-router'
import { LeadFieldList } from '@/features/lead-fields/lead-field-list'

export const Route = createFileRoute('/_app/settings/lead-fields')({
  staticData: { title: 'Lead fields' },
  component: LeadFieldList,
})
