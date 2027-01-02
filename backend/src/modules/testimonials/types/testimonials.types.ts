import type { ListOrder, TestimonialStatus } from '@prisma/client';

export const QUOTE_MAX_LENGTH = 500;
export const NAME_MAX_LENGTH = 120;
export const AFFILIATION_MAX_LENGTH = 120;
export const SOURCE_URL_MAX_LENGTH = 2000;

/** A testimonial as a website reads it. */
export type PublicTestimonial = {
  id: string;
  quote: string;
  name: string;
  // The line under the name: a role, a company or a publication.
  affiliation: string | null;
  sourceUrl: string | null;
  publishedAt: string;
};

/** A testimonial as the webhook carries it. Off the site, it has no publishedAt. */
export type WebhookTestimonial = Omit<PublicTestimonial, 'publishedAt'> & {
  status: TestimonialStatus;
  publishedAt: string | null;
};

/** A testimonial as the app reads it. */
export type TestimonialJson = WebhookTestimonial & { updatedAt: string };

export type TestimonialSettings = { order: ListOrder };

export type TestimonialWebhookType =
  | 'testimonial.published'
  | 'testimonial.updated'
  | 'testimonial.unpublished';

export type TestimonialWebhookEvent = {
  type: TestimonialWebhookType;
  organizationSlug: string;
  testimonial: WebhookTestimonial;
};
