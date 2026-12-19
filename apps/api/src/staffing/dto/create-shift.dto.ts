import { PartialType } from '@nestjs/swagger';
import {
  IsString,
  IsDateString,
  IsOptional,
  Length,
  MaxLength,
} from 'class-validator';

export class CreateShiftDto {
  @IsString()
  userId: string;

  @IsOptional()
  @IsString()
  eventId?: string;

  @IsDateString()
  startAt: string;

  @IsDateString()
  endAt: string;

  @IsString()
  @Length(1, 80)
  role: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;
}

/** Times, role and notes; the person and event stay as they are. */
export class UpdateShiftDto extends PartialType(CreateShiftDto) {}
