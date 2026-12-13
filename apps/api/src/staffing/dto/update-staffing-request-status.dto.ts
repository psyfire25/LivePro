import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export const STAFFING_REQUEST_STATUSES = [
  'PENDING',
  'APPROVED',
  'REJECTED',
] as const;
export type StaffingRequestStatus = (typeof STAFFING_REQUEST_STATUSES)[number];

export class UpdateStaffingRequestStatusDto {
  @ApiProperty({ enum: STAFFING_REQUEST_STATUSES })
  @IsIn(STAFFING_REQUEST_STATUSES)
  status!: StaffingRequestStatus;
}
