import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ScheduleService } from './schedule.service';
import { CreateScheduleItemDto } from './dto/create-schedule-item.dto';
import { UpdateScheduleItemDto } from './dto/update-schedule-item.dto';
import {
  OkResponse,
  ScheduleItemEntity,
} from '../events/entities/event.entity';
import { AccessService } from '../auth/access.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';

@ApiTags('schedule')
@Controller('events/:eventId/schedule')
export class ScheduleController {
  constructor(
    private svc: ScheduleService,
    private access: AccessService,
  ) {}

  @Get()
  @ApiOkResponse({ type: ScheduleItemEntity, isArray: true })
  async list(@CurrentUser() user: AuthUser, @Param('eventId') eventId: string) {
    await this.access.assertEvent(user.id, eventId);
    return this.svc.list(eventId);
  }

  @Post()
  @ApiCreatedResponse({ type: ScheduleItemEntity })
  async create(
    @CurrentUser() user: AuthUser,
    @Param('eventId') eventId: string,
    @Body() dto: CreateScheduleItemDto,
  ) {
    await this.access.assertEvent(user.id, eventId, 'MANAGER');
    await this.access.assertStageInEvent(eventId, dto.stageId);
    return this.svc.create(eventId, dto);
  }

  @Patch(':id')
  @ApiOkResponse({ type: ScheduleItemEntity })
  async update(
    @CurrentUser() user: AuthUser,
    @Param('eventId') eventId: string,
    @Param('id') id: string,
    @Body() dto: UpdateScheduleItemDto,
  ) {
    await this.access.assertEvent(user.id, eventId, 'MANAGER');
    await this.access.assertStageInEvent(eventId, dto.stageId);
    return this.svc.update(eventId, id, dto);
  }

  @Delete(':id')
  @ApiOkResponse({ type: OkResponse })
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('eventId') eventId: string,
    @Param('id') id: string,
  ) {
    await this.access.assertEvent(user.id, eventId, 'MANAGER');
    return this.svc.remove(eventId, id);
  }
}
