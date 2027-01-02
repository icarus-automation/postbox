import { EntryStatus } from '@prisma/client';
import { IsEnum, IsOptional, IsString, Length } from 'class-validator';

import { OrderedListQueryDTO } from '../../../../common/dto/ordered-list-query.dto';

export class FilterEntriesDTO extends OrderedListQueryDTO {
  // Without it, drafts and published ones. The archive is only ever its own list.
  @IsOptional()
  @IsEnum(EntryStatus)
  status?: EntryStatus;

  // Part of the title, in any case.
  @IsOptional()
  @IsString()
  @Length(1, 200)
  search?: string;
}
