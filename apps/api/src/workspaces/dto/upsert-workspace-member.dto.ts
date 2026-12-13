import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsString } from 'class-validator';
import { WorkspaceRole } from '../../generated/prisma/client';

export class UpsertWorkspaceMemberDto {
  @ApiProperty({ description: 'Clerk user id' }) @IsString() userId!: string;
  @ApiProperty({ enum: WorkspaceRole })
  @IsEnum(WorkspaceRole)
  role!: WorkspaceRole;
}
