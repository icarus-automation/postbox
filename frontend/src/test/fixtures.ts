import type { Admission, Admitted, MemberRole, Onboarding } from '@/features/auth/admission'
import type { Term } from '@/features/blog-terms/blog-terms'
import type { EditorPost, MediaRef, PostPage, PostSummary } from '@/features/blog/posts'
import type { Collection, CollectionField } from '@/features/collections/collections'
import type { Entry, EntryPage } from '@/features/collections/entries'
import type { LeadField } from '@/features/lead-fields/lead-fields'
import type { Lead, LeadPage, LeadValues } from '@/features/leads/leads'
import type { Testimonial, TestimonialPage } from '@/features/testimonials/testimonials'

export const SIGNED_OUT: Admission = { phase: 'signed-out' }

export const ONBOARDING: Onboarding = {
  phase: 'onboarding',
  user: { id: 'user-2', name: 'Ada Lovelace', email: 'ada@local.test' },
  password: 'sealed',
  workspaceUrlPrefix: 'handshakes.cards/',
}

export const ADMITTED: Admitted = {
  phase: 'admitted',
  user: { id: 'user-1', name: 'Ola Owner', email: 'owner@local.test' },
  password: 'sealed',
  workspaceUrlPrefix: 'handshakes.cards/',
  workspace: {
    id: 'org-1',
    name: 'Acme Inc',
    slug: 'acme-inc',
    website: 'https://acme.test',
    logoUrl: null,
    role: 'owner',
  },
}

export function admittedAs(role: MemberRole): Admitted {
  return { ...ADMITTED, workspace: { ...ADMITTED.workspace, role } }
}

function field(
  key: string,
  label: string,
  rest: Partial<LeadField> = {},
): Omit<LeadField, 'position'> {
  return {
    id: `field-${key}`,
    key,
    label,
    type: 'text',
    options: [],
    isRequired: false,
    isReadOnly: false,
    isSystem: true,
    ...rest,
  }
}

/** The built-in fields as the API sends them, then one custom field of each other type. */
export const FIELDS: LeadField[] = [
  field('candidate', 'Contact', { isRequired: true }),
  field('product', 'Product', {
    type: 'select',
    options: ['POS', 'PMS', 'Other'],
    isRequired: true,
  }),
  field('source', 'Source', { type: 'url', isRequired: true }),
  field('signal', 'What they said', { type: 'long_text', isRequired: true }),
  field('whyLead', 'Why this is a lead', { type: 'long_text' }),
  field('status', 'Status', {
    type: 'select',
    options: ['new', 'contacted', 'qualified'],
    isReadOnly: true,
  }),
  field('receivedAt', 'Received', { type: 'datetime', isReadOnly: true }),
  field('email', 'Email'),
  field('phone', 'Phone'),
  field('dealSize', 'Deal size', { type: 'number', isSystem: false }),
  // Gold was an option once. Leads that hold it keep it.
  field('tier', 'Tier', { type: 'select', options: ['Silver', 'Bronze'], isSystem: false }),
  field('followUp', 'Follow up', { type: 'date', isSystem: false }),
].map((item, position) => ({ ...item, position }))

/** An agent found it, because only an agent lead can hold a value for every field. */
export const LEAD: Lead = {
  id: 'lead-1',
  channel: 'agent',
  nowInbound: false,
  values: {
    candidate: 'Dana Reyes',
    product: 'POS',
    source: 'https://www.facebook.com/groups/indiefounders/posts/123456',
    signal: 'Asked which POS handles split bills\nfor a 40-seat cafe',
    whyLead: 'Opening a second location next month.',
    status: 'new',
    receivedAt: '2026-09-13T16:40:41.682Z',
    email: 'dana@example.com',
    phone: '+63 917 123 4567',
    dealSize: 1200,
    tier: 'Gold',
    followUp: '2026-10-01',
  },
  submissions: [],
  isArchived: false,
  createdAt: '2026-09-13T16:40:41.682Z',
  updatedAt: '2026-09-13T16:40:41.682Z',
}

/** `LEAD` with some values, and anything else, replaced. */
export function leadWith(values: LeadValues, rest: Partial<Omit<Lead, 'values'>> = {}): Lead {
  return { ...LEAD, ...rest, values: { ...LEAD.values, ...values } }
}

export function leadPage(data: Lead[] = [LEAD], meta: Partial<LeadPage['meta']> = {}): LeadPage {
  return { data, meta: { total: data.length, page: 1, limit: 20, lastPage: 1, ...meta } }
}

export const CATEGORIES: Term[] = [
  { id: 'cat-guides', name: 'Guides', slug: 'guides', postCount: 3 },
  { id: 'cat-news', name: 'News', slug: 'news', postCount: 0 },
]

export const TAGS: Term[] = [
  { id: 'tag-cafe', name: 'Cafe', slug: 'cafe', postCount: 1 },
  { id: 'tag-pos', name: 'POS', slug: 'pos', postCount: 2 },
]

export const PHOTO: MediaRef = {
  id: 'media-1',
  url: 'https://media.test/media-1.jpg',
  alt: 'A cafe counter',
  contentType: 'image/jpeg',
}

/** A draft with one block of each kind, as the API sends it. */
export const POST: EditorPost = {
  id: 'post-1',
  title: 'Choosing a POS',
  slug: 'choosing-a-pos',
  hasCustomSlug: false,
  excerpt: 'What to look for.',
  metaTitle: '',
  metaDescription: '',
  ogImage: null,
  coverImage: null,
  category: { id: 'cat-guides', name: 'Guides', slug: 'guides' },
  tags: [{ id: 'tag-pos', name: 'POS', slug: 'pos' }],
  status: 'draft',
  publishedAt: null,
  updatedAt: '2026-10-01T09:30:00.000Z',
  blocks: [
    {
      id: 'block-text',
      kind: 'rich_text',
      doc: {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Start small.' }] }],
      },
      html: '<p>Start small.</p>',
    },
    { id: 'block-heading', kind: 'heading', level: 2, text: 'Tips & tricks', anchor: 'tips--tricks' },
    { id: 'block-image', kind: 'image', image: { media: PHOTO } },
    {
      id: 'block-both',
      kind: 'media_text',
      side: 'image_left',
      image: { media: null },
      heading: 'Split bills',
      doc: {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Ask about it.' }] }],
      },
      html: '<p>Ask about it.</p>',
    },
    { id: 'block-divider', kind: 'divider' },
  ],
}

export function postSummary(rest: Partial<PostSummary> = {}): PostSummary {
  const { id, title, slug, excerpt, category, tags, status, publishedAt, updatedAt } = POST
  return { id, title, slug, excerpt, category, tags, status, publishedAt, updatedAt, ...rest }
}

export function postPage(
  data: PostSummary[] = [postSummary()],
  meta: Partial<PostPage['meta']> = {},
): PostPage {
  return { data, meta: { total: data.length, page: 1, limit: 20, lastPage: 1, ...meta } }
}

export function testimonial(rest: Partial<Testimonial> = {}): Testimonial {
  return {
    id: 'testimonial-1',
    status: 'draft',
    quote: 'It feels less like a unit and more like a home.',
    name: 'Samantha Hayes',
    affiliation: 'One-bedroom resident',
    sourceUrl: null,
    publishedAt: null,
    updatedAt: '2026-12-01T09:30:00.000Z',
    ...rest,
  }
}

export function testimonialPage(
  data: Testimonial[] = [testimonial()],
  meta: Partial<TestimonialPage['meta']> = {},
): TestimonialPage {
  return { data, meta: { total: data.length, page: 1, limit: 20, lastPage: 1, ...meta } }
}

function collectionField(
  key: string,
  label: string,
  rest: Partial<CollectionField> = {},
): Omit<CollectionField, 'position'> {
  return {
    id: `field-${key}`,
    key,
    label,
    type: 'text',
    options: [],
    isRequired: false,
    isUnique: false,
    ...rest,
  }
}

/** A collection in manual order, with a field for each kind of control. */
export const TEAM: Collection = {
  id: 'collection-1',
  key: 'team',
  name: 'Team',
  order: 'manual',
  fields: [
    collectionField('name', 'Name', { isRequired: true }),
    collectionField('email', 'Email', { type: 'email', isUnique: true }),
    collectionField('photo', 'Photo', { type: 'image' }),
    collectionField('isRemote', 'Remote', { type: 'boolean' }),
    collectionField('office', 'Office', { type: 'select', options: ['Cebu', 'Manila'] }),
  ].map((item, position) => ({ ...item, position })),
  entryCount: 2,
}

export function entry(name: string, rest: Partial<Entry> = {}): Entry {
  return {
    id: `entry-${name.toLowerCase()}`,
    status: 'draft',
    publishedAt: null,
    updatedAt: '2026-12-01T09:30:00.000Z',
    values: {
      name,
      email: `${name.toLowerCase()}@example.com`,
      photo: null,
      isRemote: true,
      office: null,
    },
    ...rest,
  }
}

export function entryPage(data: Entry[], meta: Partial<EntryPage['meta']> = {}): EntryPage {
  return { data, meta: { total: data.length, page: 1, limit: 500, lastPage: 1, ...meta } }
}
