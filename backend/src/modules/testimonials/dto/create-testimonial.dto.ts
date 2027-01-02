import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUrl,
  Length,
  MaxLength,
  ValidateIf,
} from 'class-validator';

import {
  AFFILIATION_MAX_LENGTH,
  NAME_MAX_LENGTH,
  QUOTE_MAX_LENGTH,
  SOURCE_URL_MAX_LENGTH,
} from '../types/testimonials.types';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

// A box left blank in the app is the same as no value.
const trimToNull = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() || null : value;

export class CreateTestimonialDTO {
  @Transform(trim)
  @IsString()
  @Length(1, QUOTE_MAX_LENGTH)
  quote: string;

  @Transform(trim)
  @IsString()
  @Length(1, NAME_MAX_LENGTH)
  name: string;

  @Transform(trimToNull)
  @IsOptional()
  @IsString()
  @MaxLength(AFFILIATION_MAX_LENGTH)
  affiliation?: string | null;

  // Sites put it in an href, so it is a web address and never another scheme.
  @Transform(trimToNull)
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(SOURCE_URL_MAX_LENGTH)
  sourceUrl?: string | null;

  // Left out, a new testimonial is a draft.
  @ValidateIf((_, value) => value !== undefined)
  @IsBoolean()
  isPublished?: boolean;
}
