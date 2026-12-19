import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { ModuleName } from '../../generated/prisma/client';

export class UpdateWorkspaceDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(1, 120)
  name?: string;

  @ApiProperty({ required: false, example: 'GBP' })
  @IsOptional()
  @Matches(/^[A-Z]{3}$/, { message: 'currency must be a 3-letter ISO code' })
  currency?: string;
}

export class SetModulesDto {
  @ApiProperty({ enum: ModuleName, isArray: true })
  @IsArray()
  @ArrayMinSize(1, { message: 'Keep at least one module switched on' })
  @ArrayUnique()
  @IsEnum(ModuleName, { each: true })
  modules!: ModuleName[];
}
