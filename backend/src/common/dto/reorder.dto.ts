import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsString,
} from 'class-validator';

import { MANUAL_ORDER_MAX } from '../../core/database/manual-order';

// The ids of a list in their new order, top first. Rows left out keep their places.
export class ReorderDTO {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MANUAL_ORDER_MAX)
  @ArrayUnique()
  @IsString({ each: true })
  ids: string[];
}
