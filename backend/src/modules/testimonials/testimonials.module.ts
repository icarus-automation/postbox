import { Module } from '@nestjs/common';

import { BlogModule } from '../blog/blog.module';
import { IntegrationModule } from '../integration/integration.module';
import { PublicTestimonialsController } from './public-testimonials.controller';
import { TestimonialsController } from './testimonials.controller';
import { TestimonialsService } from './testimonials.service';

@Module({
  imports: [BlogModule, IntegrationModule],
  controllers: [TestimonialsController, PublicTestimonialsController],
  providers: [TestimonialsService],
})
export class TestimonialsModule {}
