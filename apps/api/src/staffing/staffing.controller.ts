import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { StaffingService } from './staffing.service';
import { CreateShiftDto } from './dto/create-shift.dto';
import { CreateStaffingRequestDto } from './dto/create-staffing-request.dto';
import { UpdateStaffingRequestStatusDto } from './dto/update-staffing-request-status.dto';
import { AccessService } from '../auth/access.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';

@ApiTags('staffing')
@Controller('staffing')
export class StaffingController {
  constructor(
    private readonly staffingService: StaffingService,
    private readonly access: AccessService,
  ) {}

  /** People in the caller's workspaces (or one workspace) with their shifts. */
  @Get('roster')
  async getRoster(
    @CurrentUser() user: AuthUser,
    @Query('workspaceId') workspaceId?: string,
  ) {
    if (workspaceId) await this.access.assertWorkspace(user.id, workspaceId);
    const ids = workspaceId
      ? [workspaceId]
      : await this.access.workspaceIdsFor(user.id);
    return this.staffingService.getRoster(ids);
  }

  @Get('shifts')
  async getShifts(
    @CurrentUser() user: AuthUser,
    @Query('userId') userId?: string,
    @Query('eventId') eventId?: string,
  ) {
    if (eventId) await this.access.assertEvent(user.id, eventId);
    const workspaceIds = await this.access.workspaceIdsFor(user.id);
    return this.staffingService.getShifts({
      viewerId: user.id,
      workspaceIds,
      userId: userId === 'me' ? user.id : userId,
      eventId,
    });
  }

  @Post('shifts')
  async createShift(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateShiftDto,
  ) {
    if (dto.eventId) {
      const ws = await this.access.assertEvent(user.id, dto.eventId, 'MANAGER');
      if (dto.userId !== user.id) {
        // Can only roster people who belong to the event's workspace.
        await this.access.assertWorkspace(dto.userId, ws).catch(() => {
          throw new ForbiddenException(
            'User is not a member of this workspace',
          );
        });
      }
    } else if (dto.userId !== user.id) {
      throw new ForbiddenException('Shifts for other people need an eventId');
    }
    return this.staffingService.createShift(dto);
  }

  @Get('requests')
  async getRequests(@CurrentUser() user: AuthUser) {
    return this.staffingService.getRequests(
      await this.access.workspaceIdsFor(user.id),
    );
  }

  @Post('requests')
  async createRequest(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateStaffingRequestDto,
  ) {
    await this.access.assertEvent(user.id, dto.eventId, 'LEAD');
    // New requests always start PENDING; approval is a separate (manager) step.
    return this.staffingService.createRequest({ ...dto, status: undefined });
  }

  /** Approve or decline a request (managers of the event's workspace). */
  @Patch('requests/:id/status')
  async setRequestStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateStaffingRequestStatusDto,
  ) {
    const req = await this.staffingService.findRequest(id);
    if (!req) throw new NotFoundException();
    await this.access.assertEvent(user.id, req.eventId, 'MANAGER');
    return this.staffingService.setRequestStatus(id, dto.status);
  }
}
