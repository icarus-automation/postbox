import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';

// An omitted property is left alone. Unlike @IsOptional(), null is validated and
// refused instead of passing for omitted.
export const isGiven = (_body: object, value: unknown): boolean =>
  value !== undefined;

// key and type never change, so they are not accepted here.
export class UpdateFieldDTO {
  @ValidateIf(isGiven)
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  label?: string;

  @ValidateIf(isGiven)
  @IsBoolean()
  isRequired?: boolean;

  @ValidateIf(isGiven)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  @MaxLength(80, { each: true })
  options?: string[];
}
