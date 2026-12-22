import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import {
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { BookingStatus, ContractStatus } from '../generated/prisma/client';

const MAX_MONEY = 100_000_000;

export class CreateArtistDto {
  @ApiProperty() @IsString() @Length(1, 120) name!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) genre?:
    | string
    | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) agent?:
    | string
    | null;
  @ApiPropertyOptional() @IsOptional() @IsEmail() email?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(40) phone?:
    | string
    | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(80) homeCity?:
    | string
    | null;
  @ApiPropertyOptional({ description: 'Usual fee in minor units' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_MONEY)
  defaultFeeMinor?: number | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(4000) techRider?:
    | string
    | null;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  hospitalityRider?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(4000) notes?:
    | string
    | null;
}
export class UpdateArtistDto extends PartialType(CreateArtistDto) {}

export class CreateBookingDto {
  @ApiProperty() @IsString() artistId!: string;
  @ApiProperty() @IsString() eventId!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() stageId?: string | null;
  @ApiPropertyOptional({ enum: BookingStatus })
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;
  @ApiPropertyOptional() @IsOptional() @IsDateString() setStart?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsDateString() setEnd?: string | null;
  @ApiPropertyOptional({
    description: "Fee in minor units; defaults to the artist's usual fee",
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_MONEY)
  feeMinor?: number;
  @ApiPropertyOptional({ enum: ContractStatus })
  @IsOptional()
  @IsEnum(ContractStatus)
  contract?: ContractStatus;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(4000) notes?:
    | string
    | null;
}

/** The artist and event of a booking are fixed; make a new booking to change them. */
export class UpdateBookingDto extends PartialType(CreateBookingDto) {}

export class CreateContractFileDto {
  @ApiProperty({ example: 'Contract.pdf' })
  @IsString()
  @Length(1, 200)
  name!: string;

  @ApiProperty({ description: 'Bytes; up to 20 MB' })
  @IsInt()
  @Min(1, { message: 'That file is empty' })
  @Max(20 * 1024 * 1024, { message: 'Files can be up to 20 MB' })
  size!: number;
}
