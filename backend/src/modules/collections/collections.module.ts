import { Module } from '@nestjs/common';

import { BlogModule } from '../blog/blog.module';
import { IntegrationModule } from '../integration/integration.module';
import { CollectionsController } from './collections.controller';
import { CollectionsService } from './collections.service';
import { EntriesController } from './entries/entries.controller';
import { EntriesService } from './entries/entries.service';
import { CollectionFieldsController } from './fields/collection-fields.controller';
import { CollectionFieldsService } from './fields/collection-fields.service';
import { PublicCollectionsController } from './public-collections.controller';

@Module({
  imports: [BlogModule, IntegrationModule],
  controllers: [
    CollectionsController,
    CollectionFieldsController,
    EntriesController,
    PublicCollectionsController,
  ],
  providers: [CollectionsService, CollectionFieldsService, EntriesService],
})
export class CollectionsModule {}
