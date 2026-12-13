import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskStatusDto } from './dto/update-task-status.dto';
import { TaskEntity } from '../events/entities/event.entity';
import { AccessService } from '../auth/access.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';

@ApiTags('tasks')
@Controller('events/:eventId/tasks')
export class TasksController {
  constructor(
    private svc: TasksService,
    private access: AccessService,
  ) {}

  @Get()
  @ApiOkResponse({ type: TaskEntity, isArray: true })
  async list(@CurrentUser() user: AuthUser, @Param('eventId') eventId: string) {
    await this.access.assertEvent(user.id, eventId);
    return this.svc.list(eventId);
  }

  @Post()
  @ApiCreatedResponse({ type: TaskEntity })
  async create(
    @CurrentUser() user: AuthUser,
    @Param('eventId') eventId: string,
    @Body() dto: CreateTaskDto,
  ) {
    await this.access.assertEvent(user.id, eventId, 'LEAD');
    await this.access.assertStageInEvent(eventId, dto.stageId);
    return this.svc.create(eventId, dto);
  }

  @Patch(':taskId/status')
  @ApiOkResponse({ type: TaskEntity })
  async updateStatus(
    @CurrentUser() user: AuthUser,
    @Param('eventId') eventId: string,
    @Param('taskId') taskId: string,
    @Body() dto: UpdateTaskStatusDto,
  ) {
    await this.access.assertEvent(user.id, eventId);
    return this.svc.updateStatus(eventId, taskId, dto);
  }
}
