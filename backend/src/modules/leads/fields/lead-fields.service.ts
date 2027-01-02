import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { FieldCollection, type Prisma } from '@prisma/client';

import {
  isUniqueConstraintViolation,
  type UniqueConstraint,
} from '../../../core/database/prisma-errors';
import { PrismaService } from '../../../core/database/prisma.service';
import {
  FIELD_ORDER,
  newField,
  refuseStrayOptions,
} from '../../fields/field-definitions';
import type { CreateLeadFieldDTO } from './dto/create-lead-field.dto';
import type { UpdateLeadFieldDTO } from './dto/update-lead-field.dto';
import { LEAD_WHY_KEY } from './lead-system-fields';
import type { LeadField } from '../types/leads.types';

const LEAD_FIELD_SELECT = {
  id: true,
  key: true,
  label: true,
  type: true,
  options: true,
  isRequired: true,
  isReadOnly: true,
  isSystem: true,
  position: true,
} satisfies Prisma.FieldDefinitionSelect;

// One key per collection per organization. The database settles it, so two
// requests racing on the same key cannot both win.
const LEAD_FIELD_KEY_CONSTRAINT: UniqueConstraint = {
  index: 'field_definitions_organization_id_collection_key_key',
  fields: ['organization_id', 'collection', 'key'],
};

@Injectable()
export class LeadFieldsService {
  constructor(private readonly prisma: PrismaService) {}

  getAllLeadFields(organizationId: string): Promise<LeadField[]> {
    return this.prisma.fieldDefinition.findMany({
      where: { organizationId, collection: FieldCollection.lead },
      select: LEAD_FIELD_SELECT,
      orderBy: FIELD_ORDER,
    });
  }

  async createLeadField(
    organizationId: string,
    body: CreateLeadFieldDTO,
  ): Promise<LeadField> {
    const data = await newField(
      this.prisma,
      { organizationId, collection: FieldCollection.lead },
      body,
    );

    try {
      return await this.prisma.fieldDefinition.create({
        data,
        select: LEAD_FIELD_SELECT,
      });
    } catch (error) {
      if (isUniqueConstraintViolation(error, LEAD_FIELD_KEY_CONSTRAINT)) {
        throw new ConflictException(`Lead field ${body.key} already exists`);
      }
      throw error;
    }
  }

  // A required flag or options change only affects later writes. Leads keep the
  // values they already hold.
  async updateLeadField(
    organizationId: string,
    id: string,
    body: UpdateLeadFieldDTO,
  ): Promise<LeadField | null> {
    const field = await this.getLeadField(organizationId, id);

    if (!field) return null;

    if (
      field.isReadOnly &&
      (body.isRequired !== undefined || body.options !== undefined)
    ) {
      throw new BadRequestException([
        `${field.key} is read-only, so only its label and position can change`,
      ]);
    }
    refuseStrayOptions(field.type, body.options);
    if (
      field.isSystem &&
      field.key === LEAD_WHY_KEY &&
      body.isRequired !== undefined
    ) {
      throw new BadRequestException([
        `${field.key} is required on agent leads and never kept on form leads, so its required flag cannot change`,
      ]);
    }

    return this.prisma.fieldDefinition.update({
      where: { id: field.id },
      data: {
        label: body.label,
        isRequired: body.isRequired,
        options: body.options,
        position: body.position,
      },
      select: LEAD_FIELD_SELECT,
    });
  }

  // Deleting a field also deletes every value leads hold for it.
  async deleteLeadField(
    organizationId: string,
    id: string,
  ): Promise<LeadField | null> {
    const field = await this.getLeadField(organizationId, id);

    if (!field) return null;

    if (field.isSystem) {
      throw new ConflictException(
        `${field.key} is a system field and cannot be deleted`,
      );
    }

    return this.prisma.fieldDefinition.delete({
      where: { id: field.id },
      select: LEAD_FIELD_SELECT,
    });
  }

  private getLeadField(
    organizationId: string,
    id: string,
  ): Promise<LeadField | null> {
    return this.prisma.fieldDefinition.findFirst({
      where: { id, organizationId, collection: FieldCollection.lead },
      select: LEAD_FIELD_SELECT,
    });
  }
}
