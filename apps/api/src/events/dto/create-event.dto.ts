import { ApiProperty, PartialType, OmitType } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';

export enum EventType {
  CLUB_NIGHT = 'CLUB_NIGHT',
  CONCERT = 'CONCERT',
  FESTIVAL = 'FESTIVAL',
  CONFERENCE = 'CONFERENCE',
  PRIVATE = 'PRIVATE',
}

export class CreateEventDto {
  @ApiProperty() @IsString() @Length(1, 160) name!: string;
  @ApiProperty({ enum: EventType }) @IsEnum(EventType) type!: EventType;
  @ApiProperty() @IsDateString() startAt!: string;
  @ApiProperty() @IsDateString() endAt!: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string | null;
  @ApiProperty({
    required: false,
    description: "Defaults to the caller's first workspace",
  })
  @IsOptional()
  @IsString()
  workspaceId?: string;
}

/** Anything but the workspace can change. */
export class UpdateEventDto extends PartialType(
  OmitType(CreateEventDto, ['workspaceId'] as const),
) {}
