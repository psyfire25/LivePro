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
import { StagesService } from './stages.service';
import { CreateStageDto, UpdateStageDto } from './dto/create-stage.dto';
import { StageEntity } from '../events/entities/event.entity';
import { AccessService } from '../auth/access.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';

@ApiTags('stages')
@Controller('events/:eventId/stages')
export class StagesController {
  constructor(
    private svc: StagesService,
    private access: AccessService,
  ) {}

  @Get()
  @ApiOkResponse({ type: StageEntity, isArray: true })
  async list(@CurrentUser() user: AuthUser, @Param('eventId') eventId: string) {
    await this.access.assertEvent(user.id, eventId);
    return this.svc.list(eventId);
  }

  @Post()
  @ApiCreatedResponse({ type: StageEntity })
  async create(
    @CurrentUser() user: AuthUser,
    @Param('eventId') eventId: string,
    @Body() dto: CreateStageDto,
  ) {
    await this.access.assertEvent(user.id, eventId, 'MANAGER');
    return this.svc.create(eventId, dto);
  }

  @Patch(':id')
  @ApiOkResponse({ type: StageEntity })
  async update(
    @CurrentUser() user: AuthUser,
    @Param('eventId') eventId: string,
    @Param('id') id: string,
    @Body() dto: UpdateStageDto,
  ) {
    await this.access.assertEvent(user.id, eventId, 'MANAGER');
    return this.svc.update(eventId, id, dto);
  }

  @Delete(':id')
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('eventId') eventId: string,
    @Param('id') id: string,
  ) {
    await this.access.assertEvent(user.id, eventId, 'MANAGER');
    return this.svc.remove(eventId, id);
  }
}
