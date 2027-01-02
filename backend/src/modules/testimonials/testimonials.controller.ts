import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { OrgRoles, Session } from '@thallesp/nestjs-better-auth';

import { ReorderDTO } from '../../common/dto/reorder.dto';
import type { PaginatedResponse } from '../../common/responses/paginated-api.response';
import type { OrganizationSession } from '../auth/types/auth.types';
import { CreateTestimonialDTO } from './dto/create-testimonial.dto';
import { FilterTestimonialsDTO } from './dto/filter-testimonials.dto';
import { SaveTestimonialDTO } from './dto/save-testimonial.dto';
import { SaveTestimonialSettingsDTO } from './dto/save-testimonial-settings.dto';
import { TestimonialsService } from './testimonials.service';
import type { TestimonialJson, TestimonialSettings } from './types/testimonials.types';

// Session only, every route. The roles are the ones that publish posts.
@OrgRoles(['owner', 'admin', 'member'])
@Controller('testimonials')
export class TestimonialsController {
  constructor(private readonly testimonials: TestimonialsService) {}

  @Get()
  getAllTestimonials(
    @Query() query: FilterTestimonialsDTO,
    @Session() session: OrganizationSession,
  ): Promise<PaginatedResponse<TestimonialJson>> {
    return this.testimonials.getAllTestimonials(session.session.activeOrganizationId, query);
  }

  @Post()
  createTestimonial(
    @Body() body: CreateTestimonialDTO,
    @Session() session: OrganizationSession,
  ): Promise<TestimonialJson> {
    return this.testimonials.createTestimonial(session.session.activeOrganizationId, body);
  }

  @Get('settings')
  getTestimonialSettings(
    @Session() session: OrganizationSession,
  ): Promise<TestimonialSettings> {
    return this.testimonials.getTestimonialSettings(session.session.activeOrganizationId);
  }

  // These two go before :id, which would read "settings" and "order" as ids.
  @Put('settings')
  saveTestimonialSettings(
    @Body() body: SaveTestimonialSettingsDTO,
    @Session() session: OrganizationSession,
  ): Promise<TestimonialSettings> {
    return this.testimonials.saveTestimonialSettings(
      session.session.activeOrganizationId,
      body,
    );
  }

  @Put('order')
  @HttpCode(204)
  reorderTestimonials(
    @Body() body: ReorderDTO,
    @Session() session: OrganizationSession,
  ): Promise<void> {
    return this.testimonials.reorderTestimonials(
      session.session.activeOrganizationId,
      body.ids,
    );
  }

  @Put(':id')
  saveTestimonial(
    @Param('id') id: string,
    @Body() body: SaveTestimonialDTO,
    @Session() session: OrganizationSession,
  ): Promise<TestimonialJson> {
    return this.testimonials.saveTestimonial(session.session.activeOrganizationId, id, body);
  }

  @Post(':id/publish')
  publishTestimonial(
    @Param('id') id: string,
    @Session() session: OrganizationSession,
  ): Promise<TestimonialJson> {
    return this.testimonials.publishTestimonial(session.session.activeOrganizationId, id);
  }

  @Post(':id/unpublish')
  unpublishTestimonial(
    @Param('id') id: string,
    @Session() session: OrganizationSession,
  ): Promise<TestimonialJson> {
    return this.testimonials.unpublishTestimonial(session.session.activeOrganizationId, id);
  }

  @Post(':id/archive')
  archiveTestimonial(
    @Param('id') id: string,
    @Session() session: OrganizationSession,
  ): Promise<TestimonialJson> {
    return this.testimonials.archiveTestimonial(session.session.activeOrganizationId, id);
  }

  @Post(':id/restore')
  restoreTestimonial(
    @Param('id') id: string,
    @Session() session: OrganizationSession,
  ): Promise<TestimonialJson> {
    return this.testimonials.restoreTestimonial(session.session.activeOrganizationId, id);
  }

  @Delete(':id')
  @HttpCode(204)
  deleteTestimonial(
    @Param('id') id: string,
    @Session() session: OrganizationSession,
  ): Promise<void> {
    return this.testimonials.deleteTestimonial(session.session.activeOrganizationId, id);
  }
}
