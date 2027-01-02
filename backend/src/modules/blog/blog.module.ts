import { Module } from '@nestjs/common';

import { ApiKeysModule } from '../api-keys/api-keys.module';
import { IntegrationModule } from '../integration/integration.module';
import { BlogAccessController } from './webhooks/blog-access.controller';
import { BlogAccessService } from './webhooks/blog-access.service';
import { BlogWebhook } from './webhooks/blog-webhook.service';
import { CategoriesController } from './categories/categories.controller';
import { CategoriesService } from './categories/categories.service';
import { MediaController } from './media/media.controller';
import { MediaService } from './media/media.service';
import { OBJECT_STORAGE } from './media/object-storage';
import { PostsController } from './posts/posts.controller';
import { PostsService } from './posts/posts.service';
import { PublicBlogController } from './public/public-blog.controller';
import { R2ObjectStorage } from './media/r2-object-storage';
import { TagsController } from './categories/tags.controller';
import { TagsService } from './categories/tags.service';

@Module({
  imports: [ApiKeysModule, IntegrationModule],
  controllers: [
    BlogAccessController,
    MediaController,
    PostsController,
    CategoriesController,
    TagsController,
    PublicBlogController,
  ],
  providers: [
    PostsService,
    CategoriesService,
    TagsService,
    MediaService,
    BlogAccessService,
    BlogWebhook,
    { provide: OBJECT_STORAGE, useClass: R2ObjectStorage },
  ],
  exports: [BlogWebhook, MediaService],
})
export class BlogModule {}
