import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { OrgRoles, Session } from '@thallesp/nestjs-better-auth';

import type { OrganizationSession } from '../auth/types/auth.types';
import { CollectionsService } from './collections.service';
import { CreateCollectionDTO } from './dto/create-collection.dto';
import { RenameCollectionDTO } from './dto/rename-collection.dto';
import type { OrganizationCollection } from './types/collections.types';

// Session only, every route. Members read the collections to fill them, and owners and
// admins define them.
@OrgRoles(['owner', 'admin'])
@Controller('collections')
export class CollectionsController {
  constructor(private readonly collections: CollectionsService) {}

  @OrgRoles(['owner', 'admin', 'member'])
  @Get()
  getAllCollections(
    @Session() session: OrganizationSession,
  ): Promise<OrganizationCollection[]> {
    return this.collections.getAllCollections(
      session.session.activeOrganizationId,
    );
  }

  @Post()
  createCollection(
    @Body() body: CreateCollectionDTO,
    @Session() session: OrganizationSession,
  ): Promise<OrganizationCollection> {
    return this.collections.createCollection(
      session.session.activeOrganizationId,
      body,
    );
  }

  @Patch(':id')
  renameCollection(
    @Param('id') id: string,
    @Body() body: RenameCollectionDTO,
    @Session() session: OrganizationSession,
  ): Promise<OrganizationCollection> {
    return this.collections.renameCollection(
      session.session.activeOrganizationId,
      id,
      body,
    );
  }

  @Delete(':id')
  @HttpCode(204)
  deleteCollection(
    @Param('id') id: string,
    @Session() session: OrganizationSession,
  ): Promise<void> {
    return this.collections.deleteCollection(
      session.session.activeOrganizationId,
      id,
    );
  }
}
