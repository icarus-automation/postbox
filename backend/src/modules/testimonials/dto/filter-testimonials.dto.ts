import { TestimonialStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, Length } from 'class-validator';

import { OrderedListQueryDTO } from '../../../common/dto/ordered-list-query.dto';

export class FilterTestimonialsDTO extends OrderedListQueryDTO {
  // Without it, drafts and published ones. The archive is only ever its own list.
  @IsOptional()
  @IsEnum(TestimonialStatus)
  status?: TestimonialStatus;

  // Part of a quote or a name, in any case.
  @IsOptional()
  @IsString()
  @Length(1, 200)
  search?: string;
}
