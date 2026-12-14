import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { EntryKind, FinanceCategory } from '../generated/prisma/client';

const MAX_MONEY = 1_000_000_000;

export class CreateEntryDto {
  @ApiProperty({ enum: EntryKind }) @IsEnum(EntryKind) kind!: EntryKind;
  @ApiProperty({ enum: FinanceCategory })
  @IsEnum(FinanceCategory)
  category!: FinanceCategory;
  @ApiProperty() @IsString() @Length(1, 200) description!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  counterparty?: string | null;
  @ApiProperty({ description: 'Positive amount in minor units' })
  @IsInt()
  @Min(1)
  @Max(MAX_MONEY)
  amountMinor!: number;
  @ApiProperty() @IsDateString() date!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() eventId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() paid?: boolean;
}
export class UpdateEntryDto extends PartialType(CreateEntryDto) {}

export class BudgetLineDto {
  @ApiProperty({ enum: EntryKind }) @IsEnum(EntryKind) kind!: EntryKind;
  @ApiProperty({ enum: FinanceCategory })
  @IsEnum(FinanceCategory)
  category!: FinanceCategory;
  @ApiProperty() @IsInt() @Min(0) @Max(MAX_MONEY) amountMinor!: number;
}

export class SetBudgetDto {
  @ApiProperty({ type: [BudgetLineDto], description: 'Replaces the budget' })
  @IsArray()
  @ArrayMaxSize(40)
  @ValidateNested({ each: true })
  @Type(() => BudgetLineDto)
  lines!: BudgetLineDto[];
}
