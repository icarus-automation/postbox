import { queryOptions } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type TermKind = 'category' | 'tag'

/** A category or tag, as a post carries it. */
export interface TermRef {
  id: string
  name: string
  slug: string
}

/** One category or tag in the organization's list. */
export interface Term extends TermRef {
  /** Drafts count too. */
  postCount: number
}

const PATHS: Record<TermKind, string> = { category: '/blog/categories', tag: '/blog/tags' }

export function termsQuery(kind: TermKind) {
  return queryOptions({
    queryKey: ['blog-terms', kind],
    queryFn: ({ signal }) => api<Term[]>(PATHS[kind], { signal }),
  })
}

export interface TermDraft {
  name: string
  /** Categories only. Left out, the API makes one from the name or keeps the one it has. */
  slug?: string
}

/** Adds one. When the name is already in use, the API answers with the term that has it. */
export function createTerm(kind: TermKind, draft: TermDraft): Promise<Term> {
  return api<Term>(PATHS[kind], { method: 'POST', body: draft })
}

export function updateTerm(kind: TermKind, id: string, draft: TermDraft): Promise<Term> {
  return api<Term>(`${PATHS[kind]}/${encodeURIComponent(id)}`, { method: 'PATCH', body: draft })
}

/** Posts that used it stay, without it. */
export function deleteTerm(kind: TermKind, id: string): Promise<unknown> {
  return api(`${PATHS[kind]}/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

/** The list with `term` in it once, in the order the API sorts it. */
export function withTerm(terms: readonly Term[], term: Term): Term[] {
  return [...terms.filter((other) => other.id !== term.id), term].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  )
}

const SLUG_MAX_LENGTH = 200

/** The API refuses longer names. */
export const NAME_MAX_LENGTH = 80

/** The slug the API makes from a name. Empty when it has no letter or digit to use. */
export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/\p{Mark}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/, '')
}

/** What is wrong with a typed slug, or null when nothing is. */
export function slugProblem(slug: string): string | null {
  if (slug.length > SLUG_MAX_LENGTH) return `Use ${SLUG_MAX_LENGTH} characters or fewer.`
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return 'Use lowercase letters, numbers, and single hyphens.'
  }
  return null
}

export function countPosts(count: number): string {
  return `${count} ${count === 1 ? 'post' : 'posts'}`
}
