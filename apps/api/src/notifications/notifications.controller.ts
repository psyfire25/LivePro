import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  HttpCode,
  HttpStatus,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOkResponse, ApiCreatedResponse } from '@nestjs/swagger';
import {
  NotificationsService,
  PushSubscription,
} from './notifications.service';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { UpdateNotificationDto } from './dto/update-notification.dto';
import { FilterNotificationsDto } from './dto/filter-notifications.dto';
import { NotificationEntity } from './entities/notification.entity';
import { AccessService } from '../auth/access.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { Public } from '../auth/public.decorator';

/**
 * Callers only ever see and change their own notifications. The `:userId`
 * path segment is kept for compatibility but must be the caller (or "me").
 */
function self(user: AuthUser, userId: string): string {
  if (userId !== 'me' && userId !== user.id) {
    throw new ForbiddenException('You can only access your own notifications');
  }
  return user.id;
}

@ApiTags('notifications')
@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly service: NotificationsService,
    private readonly access: AccessService,
  ) {}

  /** Notify yourself, or (MANAGER+) a member of a workspace you manage. */
  @Post()
  @ApiCreatedResponse({ type: NotificationEntity })
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateNotificationDto,
  ) {
    if (dto.workspaceId) {
      await this.access.assertWorkspace(
        user.id,
        dto.workspaceId,
        dto.userId === user.id ? 'STAFF' : 'MANAGER',
      );
      if (dto.userId !== user.id) {
        await this.access
          .assertWorkspace(dto.userId, dto.workspaceId)
          .catch(() => {
            throw new ForbiddenException('Recipient is not in this workspace');
          });
      }
    } else if (dto.userId !== user.id) {
      throw new BadRequestException(
        'workspaceId is required to notify someone else',
      );
    }
    if (dto.eventId) await this.access.assertEvent(user.id, dto.eventId);
    return this.service.create(dto);
  }

  @Get('user/:userId')
  @ApiOkResponse({ type: NotificationEntity, isArray: true })
  findByUser(
    @CurrentUser() user: AuthUser,
    @Param('userId') userId: string,
    @Query() filter: FilterNotificationsDto,
  ) {
    return this.service.findByUser(self(user, userId), filter);
  }

  @Get('user/:userId/count')
  @ApiOkResponse({ type: Number })
  getUnreadCount(
    @CurrentUser() user: AuthUser,
    @Param('userId') userId: string,
  ) {
    return this.service.getUnreadCount(self(user, userId));
  }

  @Patch('user/:userId/mark-all-read')
  @HttpCode(HttpStatus.NO_CONTENT)
  markAllAsRead(
    @CurrentUser() user: AuthUser,
    @Param('userId') userId: string,
  ) {
    return this.service.markAllAsRead(self(user, userId));
  }

  @Patch(':id')
  @ApiOkResponse({ type: NotificationEntity })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateNotificationDto,
  ) {
    return this.service.update(id, user.id, dto);
  }

  @Patch(':id/read')
  @HttpCode(HttpStatus.NO_CONTENT)
  markAsRead(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.markAsRead(id, user.id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  delete(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.service.delete(id, user.id);
  }

  @Public()
  @Get('push/vapid-public-key')
  @ApiOkResponse({ type: String })
  getVapidPublicKey() {
    return { publicKey: this.service.getVapidPublicKey() };
  }

  @Post('push/subscribe')
  @HttpCode(HttpStatus.CREATED)
  subscribeToPush(
    @CurrentUser() user: AuthUser,
    @Body() body: { subscription: PushSubscription },
  ) {
    return this.service.subscribeToPush(user.id, body.subscription);
  }

  @Post('push/unsubscribe')
  @HttpCode(HttpStatus.NO_CONTENT)
  unsubscribeFromPush(
    @CurrentUser() user: AuthUser,
    @Body() body: { endpoint: string },
  ) {
    return this.service.unsubscribeFromPush(body.endpoint, user.id);
  }

  /** Sends a test push to the caller's own devices. */
  @Post('push/test')
  @HttpCode(HttpStatus.OK)
  testPush(
    @CurrentUser() user: AuthUser,
    @Body() body: { title: string; message: string },
  ) {
    return this.service.sendPushNotification(user.id, {
      title: body.title,
      body: body.message,
    });
  }
}
