import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

// The name is all that changes once a collection is made.
export class RenameCollectionDTO {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 80)
  name: string;
}
