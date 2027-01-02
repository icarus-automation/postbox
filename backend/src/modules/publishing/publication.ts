import { ConflictException } from '@nestjs/common';

// Where a testimonial or a collection entry stands. publishedAt is set only while it
// is published.
export type Publication = {
  status: 'draft' | 'published' | 'archived';
  publishedAt: Date | null;
};

export const DRAFT: Publication = { status: 'draft', publishedAt: null };
export const ARCHIVED: Publication = { status: 'archived', publishedAt: null };

export function publishedNow(): Publication {
  return { status: 'published', publishedAt: new Date() };
}

// What turning it on or off on the site changes, or null when it is there already.
// `name` is what the message calls it, such as "Testimonial".
export function publicationChange(
  current: Publication,
  isPublished: boolean,
  name: string,
): Publication | null {
  if (isPublished === (current.status === 'published')) return null;
  if (!isPublished) return DRAFT;
  if (current.status === 'archived') {
    throw new ConflictException(
      `${name} is archived. Restore it before you publish it.`,
    );
  }
  return publishedNow();
}

// What the site is told about a write, or null when it reads the same as before.
export function siteChange(
  before: Publication,
  after: Publication,
  readsDifferently: boolean,
): 'published' | 'unpublished' | 'updated' | null {
  const wasLive = before.status === 'published';
  const isLive = after.status === 'published';
  if (wasLive !== isLive) return isLive ? 'published' : 'unpublished';
  return isLive && readsDifferently ? 'updated' : null;
}
