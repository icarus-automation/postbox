import { ListOrder } from '@prisma/client';
import { IsEnum, Matches, MaxLength } from 'class-validator';

import { SLUG_PATTERN } from '../../blog/posts/document/slugs';
import { RenameCollectionDTO } from './rename-collection.dto';

export class CreateCollectionDTO extends RenameCollectionDTO {
  // In the public URL, so it is set here and never changes.
  @Matches(SLUG_PATTERN, {
    message: 'key must be lowercase letters and digits, joined by single hyphens',
  })
  @MaxLength(40)
  key: string;

  @IsEnum(ListOrder)
  order: ListOrder;
}
