import { IsBoolean, IsObject, ValidateIf } from 'class-validator';

import { isGiven } from '../../../fields/dto/update-field.dto';

export class UpdateEntryDTO {
  // Only the keys given change, and null clears one.
  @ValidateIf(isGiven)
  @IsObject()
  values?: Record<string, unknown>;

  // Left out, the entry keeps its state.
  @ValidateIf(isGiven)
  @IsBoolean()
  isPublished?: boolean;
}
