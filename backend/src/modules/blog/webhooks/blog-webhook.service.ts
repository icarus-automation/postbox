import { Injectable, Logger } from '@nestjs/common';

import { PrismaService } from '../../../core/database/prisma.service';
import { deliverBlogWebhook, type SiteWebhookEvent } from './blog-webhook';

@Injectable()
export class BlogWebhook {
  private readonly logger = new Logger(BlogWebhook.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Tells the organization's site, if it has a webhook. Runs after the response. */
  emit(organizationId: string, event: SiteWebhookEvent): void {
    void this.dispatch(organizationId, event).catch(() => {
      this.logger.error(
        `blog webhook ${event.type} for ${event.organizationSlug} failed`,
      );
    });
  }

  deliver(
    event: SiteWebhookEvent,
    access: { url: string; secret: string },
  ): Promise<void> {
    return deliverBlogWebhook(event, access);
  }

  private async dispatch(organizationId: string, event: SiteWebhookEvent): Promise<void> {
    const access = await this.prisma.blogAccess.findUnique({
      where: { organizationId },
      select: { webhookUrl: true, webhookSecret: true },
    });
    if (!access?.webhookUrl || !access.webhookSecret) return;
    await this.deliver(event, {
      url: access.webhookUrl,
      secret: access.webhookSecret,
    });
  }
}
