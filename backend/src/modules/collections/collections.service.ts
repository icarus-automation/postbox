import { ConflictException, Injectable } from '@nestjs/common';

import {
  isUniqueConstraintViolation,
  type UniqueConstraint,
} from '../../core/database/prisma-errors';
import { PrismaService } from '../../core/database/prisma.service';
import {
  COLLECTION_SELECT,
  lockCollection,
  toCollectionJson,
} from './collection-store';
import type { CreateCollectionDTO } from './dto/create-collection.dto';
import type { RenameCollectionDTO } from './dto/rename-collection.dto';
import type { OrganizationCollection } from './types/collections.types';

const COLLECTION_KEY_CONSTRAINT: UniqueConstraint = {
  index: 'collections_organization_id_key_key',
  fields: ['organization_id', 'key'],
};

@Injectable()
export class CollectionsService {
  constructor(private readonly prisma: PrismaService) {}

  async getAllCollections(
    organizationId: string,
  ): Promise<OrganizationCollection[]> {
    const collections = await this.prisma.collection.findMany({
      where: { organizationId },
      select: COLLECTION_SELECT,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return collections.map(toCollectionJson);
  }

  async createCollection(
    organizationId: string,
    { key, name, order }: CreateCollectionDTO,
  ): Promise<OrganizationCollection> {
    try {
      const collection = await this.prisma.collection.create({
        data: { organizationId, key, name, order },
        select: COLLECTION_SELECT,
      });
      return toCollectionJson(collection);
    } catch (error) {
      if (isUniqueConstraintViolation(error, COLLECTION_KEY_CONSTRAINT)) {
        throw new ConflictException('Another collection already uses this key');
      }
      throw error;
    }
  }

  async renameCollection(
    organizationId: string,
    id: string,
    { name }: RenameCollectionDTO,
  ): Promise<OrganizationCollection> {
    return this.prisma.$transaction(async (tx) => {
      const collection = await lockCollection(tx, organizationId, id);
      await tx.collection.update({ where: { id }, data: { name } });
      return toCollectionJson({ ...collection, name });
    });
  }

  // Its fields go with it. Entries never do, so someone has to delete those first.
  async deleteCollection(organizationId: string, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { _count: count } = await lockCollection(tx, organizationId, id);
      if (count.entries > 0) {
        throw new ConflictException(
          'This collection still has entries. Delete them first, archived ones included.',
        );
      }
      await tx.collection.delete({ where: { id } });
    });
  }
}
