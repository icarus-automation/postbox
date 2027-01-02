import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

// What every new field is made from. Each owner adds the types it takes.
export class CreateFieldDTO {
  @Matches(/^[a-z][a-zA-Z0-9]*$/, {
    message:
      'key must start with a lowercase letter and contain only letters and digits',
  })
  @MaxLength(40)
  key: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  label: string;

  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;

  // Required on select fields and refused on the rest, which newField checks because
  // it depends on type.
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(80, { each: true })
  options?: string[];
}
