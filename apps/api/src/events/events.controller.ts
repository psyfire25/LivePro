import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiOkResponse,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { EventsService } from './events.service';
import { CreateEventDto, UpdateEventDto } from './dto/create-event.dto';
import { EventDetailEntity, EventEntity } from './entities/event.entity';
import { AccessService } from '../auth/access.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';

@ApiTags('events')
@Controller('events')
export class EventsController {
  constructor(
    private svc: EventsService,
    private access: AccessService,
  ) {}

  @Get()
  @ApiOkResponse({ type: EventEntity, isArray: true })
  @ApiQuery({ name: 'workspaceId', required: false })
  async list(
    @CurrentUser() user: AuthUser,
    @Query('workspaceId') workspaceId?: string,
  ) {
    if (workspaceId) {
      await this.access.assertWorkspace(user.id, workspaceId);
      return this.svc.list([workspaceId]);
    }
    return this.svc.list(await this.access.workspaceIdsFor(user.id));
  }

  @Get(':id')
  @ApiOkResponse({ type: EventDetailEntity })
  async get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.access.assertEvent(user.id, id);
    return this.svc.get(id);
  }

  @Post()
  @ApiCreatedResponse({ type: EventEntity })
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateEventDto) {
    const workspaceId =
      dto.workspaceId ?? (await this.access.defaultWorkspaceId(user.id));
    await this.access.assertWorkspace(user.id, workspaceId, 'MANAGER');
    return this.svc.create({ ...dto, workspaceId });
  }

  @Patch(':id')
  @ApiOkResponse({ type: EventEntity })
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateEventDto,
  ) {
    await this.access.assertEvent(user.id, id, 'MANAGER');
    return this.svc.update(id, dto);
  }

  /** Directors only: it takes everything planned for the event with it. */
  @Delete(':id')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.access.assertEvent(user.id, id, 'DIRECTOR');
    return this.svc.remove(id);
  }
}
