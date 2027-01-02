import { Controller, Get, Query, UseGuards, UseInterceptors } from '@nestjs/common';
import { AllowAnonymous } from '@thallesp/nestjs-better-auth';

import { PaginationQueryDTO } from '../../common/dto/pagination-query.dto';
import type { PaginatedResponse } from '../../common/responses/paginated-api.response';
import { CurrentOrganizationId } from '../api-keys/decorators/current-organization-id.decorator';
import { PublicBlogInterceptor } from '../blog/public/public-blog.interceptor';
import { IntegrationKeyGuard } from '../integration/key/integration-key.guard';
import { TestimonialsService } from './testimonials.service';
import type { PublicTestimonial } from './types/testimonials.types';

@AllowAnonymous()
@UseGuards(IntegrationKeyGuard)
@UseInterceptors(PublicBlogInterceptor)
@Controller('public/:orgSlug/testimonials')
export class PublicTestimonialsController {
  constructor(private readonly testimonials: TestimonialsService) {}

  @Get()
  getPublishedTestimonials(
    @Query() query: PaginationQueryDTO,
    @CurrentOrganizationId() organizationId: string,
  ): Promise<PaginatedResponse<PublicTestimonial>> {
    return this.testimonials.getPublishedTestimonials(organizationId, query);
  }
}
