import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { OrgRoles, Session } from '@thallesp/nestjs-better-auth';

import { ReorderDTO } from '../../../common/dto/reorder.dto';
import type { PaginatedResponse } from '../../../common/responses/paginated-api.response';
import type { OrganizationSession } from '../../auth/types/auth.types';
import type { EntryJson } from '../types/collections.types';
import { CreateEntryDTO } from './dto/create-entry.dto';
import { FilterEntriesDTO } from './dto/filter-entries.dto';
import { UpdateEntryDTO } from './dto/update-entry.dto';
import { EntriesService } from './entries.service';

// Session only, every route. The roles are the ones that publish posts.
@OrgRoles(['owner', 'admin', 'member'])
@Controller('collections/:collectionId/entries')
export class EntriesController {
  constructor(private readonly entries: EntriesService) {}

  @Get()
  getAllEntries(
    @Param('collectionId') collectionId: string,
    @Query() query: FilterEntriesDTO,
    @Session() session: OrganizationSession,
  ): Promise<PaginatedResponse<EntryJson>> {
    return this.entries.getAllEntries(organizationOf(session), collectionId, query);
  }

  @Post()
  createEntry(
    @Param('collectionId') collectionId: string,
    @Body() body: CreateEntryDTO,
    @Session() session: OrganizationSession,
  ): Promise<EntryJson> {
    return this.entries.createEntry(organizationOf(session), collectionId, body);
  }

  @Put('order')
  @HttpCode(204)
  reorderEntries(
    @Param('collectionId') collectionId: string,
    @Body() body: ReorderDTO,
    @Session() session: OrganizationSession,
  ): Promise<void> {
    return this.entries.reorderEntries(organizationOf(session), collectionId, body.ids);
  }

  @Patch(':id')
  updateEntry(
    @Param('collectionId') collectionId: string,
    @Param('id') id: string,
    @Body() body: UpdateEntryDTO,
    @Session() session: OrganizationSession,
  ): Promise<EntryJson> {
    return this.entries.updateEntry(organizationOf(session), collectionId, id, body);
  }

  @Post(':id/publish')
  publishEntry(
    @Param('collectionId') collectionId: string,
    @Param('id') id: string,
    @Session() session: OrganizationSession,
  ): Promise<EntryJson> {
    return this.entries.publishEntry(organizationOf(session), collectionId, id);
  }

  @Post(':id/unpublish')
  unpublishEntry(
    @Param('collectionId') collectionId: string,
    @Param('id') id: string,
    @Session() session: OrganizationSession,
  ): Promise<EntryJson> {
    return this.entries.unpublishEntry(organizationOf(session), collectionId, id);
  }

  @Post(':id/archive')
  archiveEntry(
    @Param('collectionId') collectionId: string,
    @Param('id') id: string,
    @Session() session: OrganizationSession,
  ): Promise<EntryJson> {
    return this.entries.archiveEntry(organizationOf(session), collectionId, id);
  }

  @Post(':id/restore')
  restoreEntry(
    @Param('collectionId') collectionId: string,
    @Param('id') id: string,
    @Session() session: OrganizationSession,
  ): Promise<EntryJson> {
    return this.entries.restoreEntry(organizationOf(session), collectionId, id);
  }

  @Delete(':id')
  @HttpCode(204)
  deleteEntry(
    @Param('collectionId') collectionId: string,
    @Param('id') id: string,
    @Session() session: OrganizationSession,
  ): Promise<void> {
    return this.entries.deleteEntry(organizationOf(session), collectionId, id);
  }
}

function organizationOf(session: OrganizationSession): string {
  return session.session.activeOrganizationId;
}
