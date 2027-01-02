import { FieldType } from '@prisma/client';
import { IsIn } from 'class-validator';

import { CreateFieldDTO } from '../../../fields/dto/create-field.dto';

// datetime stays with the read-only system fields for now, and image is for
// collections only.
const LEAD_FIELD_TYPES = [
  FieldType.text,
  FieldType.long_text,
  FieldType.number,
  FieldType.select,
  FieldType.url,
  FieldType.email,
  FieldType.boolean,
  FieldType.date,
];

export class CreateLeadFieldDTO extends CreateFieldDTO {
  @IsIn(LEAD_FIELD_TYPES)
  type: FieldType;
}
