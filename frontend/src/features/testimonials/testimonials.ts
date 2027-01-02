import type { PublicationStatus } from '@/features/publishing/publication'

export interface Testimonial {
  id: string
  status: PublicationStatus
  /** Plain text, line breaks included. */
  quote: string
  name: string
  /** The line under the name: a role, a company or a publication. */
  affiliation: string | null
  sourceUrl: string | null
  publishedAt: string | null
  updatedAt: string
}

export interface TestimonialPage {
  data: Testimonial[]
  meta: { total: number; page: number; limit: number; lastPage: number }
}

/** What the dialog sends, for a new testimonial and a saved one. */
export interface TestimonialBody {
  quote: string
  name: string
  affiliation: string | null
  sourceUrl: string | null
  /** Left out, a new one is a draft, and a saved one stays in the state it is in. */
  isPublished?: boolean
}

/** The API refuses longer ones. */
export const QUOTE_MAX_LENGTH = 500
export const NAME_MAX_LENGTH = 120
export const AFFILIATION_MAX_LENGTH = 120
export const SOURCE_URL_MAX_LENGTH = 2000

/** Counts an emoji as one character, as the API does. */
export function characterCount(text: string): number {
  return Array.from(text).length
}
