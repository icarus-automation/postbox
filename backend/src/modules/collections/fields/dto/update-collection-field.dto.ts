import { IsBoolean, ValidateIf } from 'class-validator';

import { isGiven, UpdateFieldDTO } from '../../../fields/dto/update-field.dto';

export class UpdateCollectionFieldDTO extends UpdateFieldDTO {
  @ValidateIf(isGiven)
  @IsBoolean()
  isUnique?: boolean;
}
