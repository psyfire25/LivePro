import { ApiProperty, PartialType } from '@nestjs/swagger';
import {
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { TaskPriorityEntity } from '../../events/entities/event.entity';

export class CreateTaskDto {
  @ApiProperty() @IsString() @Length(1, 200) title!: string;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string | null;
  @ApiProperty({ enum: TaskPriorityEntity, required: false })
  @IsOptional()
  @IsEnum(TaskPriorityEntity)
  priority?: TaskPriorityEntity;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  dueAt?: string | null;
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  stageId?: string | null;
}

export class UpdateTaskDto extends PartialType(CreateTaskDto) {}
