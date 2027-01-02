import {
  Body,
  Controller,
  Delete,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { OrgRoles, Session } from '@thallesp/nestjs-better-auth';

import { ReorderDTO } from '../../../common/dto/reorder.dto';
import type { OrganizationSession } from '../../auth/types/auth.types';
import type { CollectionField } from '../types/collections.types';
import { CollectionFieldsService } from './collection-fields.service';
import { CreateCollectionFieldDTO } from './dto/create-collection-field.dto';
import { UpdateCollectionFieldDTO } from './dto/update-collection-field.dto';

// Members read the fields with their collection, in GET /collections.
@OrgRoles(['owner', 'admin'])
@Controller('collections/:collectionId/fields')
export class CollectionFieldsController {
  constructor(private readonly fields: CollectionFieldsService) {}

  @Post()
  createCollectionField(
    @Param('collectionId') collectionId: string,
    @Body() body: CreateCollectionFieldDTO,
    @Session() session: OrganizationSession,
  ): Promise<CollectionField> {
    return this.fields.createCollectionField(
      session.session.activeOrganizationId,
      collectionId,
      body,
    );
  }

  @Put('order')
  @HttpCode(204)
  reorderCollectionFields(
    @Param('collectionId') collectionId: string,
    @Body() body: ReorderDTO,
    @Session() session: OrganizationSession,
  ): Promise<void> {
    return this.fields.reorderCollectionFields(
      session.session.activeOrganizationId,
      collectionId,
      body.ids,
    );
  }

  @Patch(':id')
  updateCollectionField(
    @Param('collectionId') collectionId: string,
    @Param('id') id: string,
    @Body() body: UpdateCollectionFieldDTO,
    @Session() session: OrganizationSession,
  ): Promise<CollectionField> {
    return this.fields.updateCollectionField(
      session.session.activeOrganizationId,
      collectionId,
      id,
      body,
    );
  }

  @Delete(':id')
  @HttpCode(204)
  deleteCollectionField(
    @Param('collectionId') collectionId: string,
    @Param('id') id: string,
    @Session() session: OrganizationSession,
  ): Promise<void> {
    return this.fields.deleteCollectionField(
      session.session.activeOrganizationId,
      collectionId,
      id,
    );
  }
}
