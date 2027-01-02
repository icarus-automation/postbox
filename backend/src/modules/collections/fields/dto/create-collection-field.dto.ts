import { FieldType } from '@prisma/client';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';

import { CreateFieldDTO } from '../../../fields/dto/create-field.dto';

// Every type but datetime, which only the read-only lead fields use.
const COLLECTION_FIELD_TYPES = [
  FieldType.text,
  FieldType.long_text,
  FieldType.number,
  FieldType.select,
  FieldType.url,
  FieldType.email,
  FieldType.boolean,
  FieldType.date,
  FieldType.image,
];

export class CreateCollectionFieldDTO extends CreateFieldDTO {
  @IsIn(COLLECTION_FIELD_TYPES)
  type: FieldType;

  @IsOptional()
  @IsBoolean()
  isUnique?: boolean;
}
