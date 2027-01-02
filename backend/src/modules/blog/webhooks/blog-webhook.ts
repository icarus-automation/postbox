import { createHmac } from 'node:crypto';

import { Logger } from '@nestjs/common';

import type { EntryWebhookEvent } from '../../collections/types/collections.types';
import type { TestimonialWebhookEvent } from '../../testimonials/types/testimonials.types';
import type { BlogWebhookEvent } from '../posts/document/blog.types';

// One URL per organization hears about its posts, testimonials and collection entries.
export type SiteWebhookEvent =
  | BlogWebhookEvent
  | TestimonialWebhookEvent
  | EntryWebhookEvent;

const logger = new Logger('BlogWebhook');

export async function deliverBlogWebhook(
  event: SiteWebhookEvent,
  access: { url: string; secret: string },
): Promise<void> {
  const { type, organizationSlug, ...subject } = event;
  const body = JSON.stringify({ type, organizationSlug, ...subject });
  const signature = createHmac('sha256', access.secret).update(body).digest('hex');
  try {
    const response = await fetch(access.url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'X-Blog-Signature': `sha256=${signature}`,
      },
      body,
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) {
      logger.error(
        `blog webhook ${event.type} for ${event.organizationSlug} returned ${response.status}`,
      );
    }
  } catch {
    logger.error(
      `blog webhook ${event.type} for ${event.organizationSlug} failed`,
    );
  }
}
