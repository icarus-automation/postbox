import { ListOrder } from '@prisma/client';
import { IsEnum } from 'class-validator';

export class SaveTestimonialSettingsDTO {
  @IsEnum(ListOrder)
  order: ListOrder;
}
