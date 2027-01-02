import { queryOptions, type QueryClient } from '@tanstack/react-query'
import {
  pageSize,
  type ListOrder,
  type PublicationMove,
  type PublicationStatus,
} from '@/features/publishing/publication'
import { api } from '@/lib/api'
import type { Testimonial, TestimonialBody, TestimonialPage } from './testimonials'

export interface TestimonialsFilter {
  /** Decides how many a page holds. */
  order: ListOrder
  page: number
  status?: PublicationStatus
  search?: string
}

/** How the testimonials are listed, here and on the website. */
export const testimonialSettingsQuery = queryOptions({
  queryKey: ['testimonials', 'settings'],
  queryFn: ({ signal }) => api<{ order: ListOrder }>('/testimonials/settings', { signal }),
})

const LISTS_KEY = ['testimonials', 'list']

export function testimonialsPageQuery({ order, ...filter }: TestimonialsFilter) {
  const params = { ...filter, limit: pageSize(order) }
  return queryOptions({
    queryKey: [...LISTS_KEY, params],
    queryFn: ({ signal }) => api<TestimonialPage>('/testimonials', { params, signal }),
  })
}

/** Reads the list on screen again after a change. The others read again when they open. */
export function refreshTestimonials(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: LISTS_KEY })
}

export function saveTestimonialOrder(order: ListOrder): Promise<{ order: ListOrder }> {
  return api('/testimonials/settings', { method: 'PUT', body: { order } })
}

/** Puts these in the order given. Any that are left out keep their places. */
export async function reorderTestimonials(ids: string[]): Promise<void> {
  await api('/testimonials/order', { method: 'PUT', body: { ids } })
}

function testimonialPath(id: string): string {
  return `/testimonials/${encodeURIComponent(id)}`
}

export function createTestimonial(body: TestimonialBody): Promise<Testimonial> {
  return api<Testimonial>('/testimonials', { method: 'POST', body })
}

export function saveTestimonial(id: string, body: TestimonialBody): Promise<Testimonial> {
  return api<Testimonial>(testimonialPath(id), { method: 'PUT', body })
}

/** Moves it to another state. Restoring makes it a draft, even if it was published before. */
export function moveTestimonial(id: string, move: PublicationMove): Promise<Testimonial> {
  return api<Testimonial>(`${testimonialPath(id)}/${move}`, { method: 'POST', body: {} })
}

/** Deletes it for good, and takes it off the site if it was there. */
export async function deleteTestimonial(id: string): Promise<void> {
  await api(testimonialPath(id), { method: 'DELETE' })
}
