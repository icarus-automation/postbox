import { Controller, Get, Param, Query, UseGuards, UseInterceptors } from '@nestjs/common';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';

import { PaginationQueryDTO } from '../../common/dto/pagination-query.dto';
import type { PaginatedResponse } from '../../common/responses/paginated-api.response';
import { CurrentOrganizationId } from '../api-keys/decorators/current-organization-id.decorator';
import { PublicBlogInterceptor } from '../blog/public/public-blog.interceptor';
import { IntegrationKeyGuard } from '../integration/key/integration-key.guard';
import { EntriesService } from './entries/entries.service';
import type { PublicEntry } from './types/collections.types';

@AllowAnonymous()
@UseGuards(IntegrationKeyGuard)
@UseInterceptors(PublicBlogInterceptor)
@Controller('public/:orgSlug/collections')
export class PublicCollectionsController {
  constructor(private readonly entries: EntriesService) {}

  @Get(':key')
  getPublishedEntries(
    @Param('key') key: string,
    @Query() query: PaginationQueryDTO,
    @CurrentOrganizationId() organizationId: string,
  ): Promise<PaginatedResponse<PublicEntry>> {
    return this.entries.getPublishedEntries(organizationId, key, query);
  }
}
