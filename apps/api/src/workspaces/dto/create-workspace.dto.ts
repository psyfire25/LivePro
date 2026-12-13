import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayUnique,
  IsArray,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ModuleName } from '../../generated/prisma/client';

export class CreateWorkspaceDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(120) name!: string;

  @ApiProperty({
    enum: ModuleName,
    isArray: true,
    required: false,
    description: 'Modules to switch on. Defaults to PRODUCTION.',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsEnum(ModuleName, { each: true })
  modules?: ModuleName[];
}
