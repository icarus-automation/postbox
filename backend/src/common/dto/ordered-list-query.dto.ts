import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

import { MANUAL_ORDER_MAX } from '../../core/database/manual-order';
import { PageQueryDTO } from './pagination-query.dto';

// A list people can drag into order has to be on one page, so this allows a long one.
export class OrderedListQueryDTO extends PageQueryDTO {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MANUAL_ORDER_MAX)
  limit: number = 10;
}
