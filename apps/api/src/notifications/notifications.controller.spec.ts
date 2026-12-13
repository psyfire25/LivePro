import { Test } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import {
  accessProvider,
  alice,
  mockAccess,
  type AccessMock,
} from '../auth/testing';

describe('NotificationsController', () => {
  let controller: NotificationsController;
  let access: AccessMock;
  const svc = {
    create: jest.fn(),
    findByUser: jest.fn(),
    getUnreadCount: jest.fn(),
    markAllAsRead: jest.fn(),
    update: jest.fn(),
    markAsRead: jest.fn(),
    delete: jest.fn(),
    getVapidPublicKey: jest.fn(),
    subscribeToPush: jest.fn(),
    unsubscribeFromPush: jest.fn(),
    sendPushNotification: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    access = mockAccess();
    const module = await Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [
        { provide: NotificationsService, useValue: svc },
        accessProvider(access),
      ],
    }).compile();
    controller = module.get(NotificationsController);
  });

  it('refuses to read someone else’s notifications', () => {
    expect(() => controller.findByUser(alice, 'user_bob', {} as any)).toThrow(
      ForbiddenException,
    );
    expect(svc.findByUser).not.toHaveBeenCalled();
  });

  it('accepts "me"', () => {
    void controller.getUnreadCount(alice, 'me');
    expect(svc.getUnreadCount).toHaveBeenCalledWith(alice.id);
  });

  it('scopes updates to the caller', () => {
    void controller.markAsRead(alice, 'n1');
    expect(svc.markAsRead).toHaveBeenCalledWith('n1', alice.id);
  });

  it('needs a workspace to notify someone else', async () => {
    await expect(
      controller.create(alice, {
        userId: 'user_bob',
        type: 'TASK_ASSIGNED',
        title: 't',
        message: 'm',
      } as any),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('needs MANAGER to notify a colleague', async () => {
    await controller.create(alice, {
      userId: 'user_bob',
      workspaceId: 'ws1',
      type: 'TASK_ASSIGNED',
      title: 't',
      message: 'm',
    } as any);
    expect(access.assertWorkspace).toHaveBeenCalledWith(
      alice.id,
      'ws1',
      'MANAGER',
    );
    expect(access.assertWorkspace).toHaveBeenCalledWith('user_bob', 'ws1');
    expect(svc.create).toHaveBeenCalled();
  });

  it('subscribes push for the caller, not a body userId', () => {
    const sub = { endpoint: 'https://push', keys: { p256dh: 'a', auth: 'b' } };
    void controller.subscribeToPush(alice, { subscription: sub });
    expect(svc.subscribeToPush).toHaveBeenCalledWith(alice.id, sub);
  });
});
