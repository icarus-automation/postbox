import { IsBoolean, IsObject, ValidateIf } from 'class-validator';

import { isGiven } from '../../../fields/dto/update-field.dto';

export class CreateEntryDTO {
  // Keyed by field key. EntriesService checks each one against its field. An image is
  // the id that confirming the upload answered with.
  @IsObject()
  values: Record<string, unknown>;

  // Left out, a new entry is a draft.
  @ValidateIf(isGiven)
  @IsBoolean()
  isPublished?: boolean;
}
