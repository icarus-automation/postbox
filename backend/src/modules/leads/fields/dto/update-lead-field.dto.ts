import { IsInt, Min, ValidateIf } from 'class-validator';

import { isGiven, UpdateFieldDTO } from '../../../fields/dto/update-field.dto';

export class UpdateLeadFieldDTO extends UpdateFieldDTO {
  @ValidateIf(isGiven)
  @IsInt()
  @Min(0)
  position?: number;
}
