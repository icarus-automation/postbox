import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

const MAX_PIXELS = 100_000;

export class ConfirmMediaDTO {
  @IsString()
  @Length(1, 500)
  storageKey: string;

  @IsString()
  @Length(1, 500)
  alt: string;

  // In pixels. Sites use them to hold an image's place while it loads.
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_PIXELS)
  width?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_PIXELS)
  height?: number;
}
