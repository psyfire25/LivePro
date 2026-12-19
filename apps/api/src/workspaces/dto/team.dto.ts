import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { WorkspaceRole } from '../../generated/prisma/client';

export class SetRoleDto {
  @ApiProperty({ enum: WorkspaceRole })
  @IsEnum(WorkspaceRole)
  role!: WorkspaceRole;
}

export class CreateInviteDto {
  @ApiProperty({ enum: WorkspaceRole })
  @IsEnum(WorkspaceRole)
  role!: WorkspaceRole;

  @ApiProperty({
    required: false,
    description: 'Who it is for, e.g. a name or email. Only a reminder.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  label?: string | null;
}
