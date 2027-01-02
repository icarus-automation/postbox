import { createFileRoute } from '@tanstack/react-router'
import { validatePublicationSearch } from '@/features/publishing/publication'
import { TestimonialList } from '@/features/testimonials/testimonial-list'

export const Route = createFileRoute('/_app/testimonials')({
  validateSearch: validatePublicationSearch,
  staticData: { title: 'Testimonials' },
  component: TestimonialList,
})
