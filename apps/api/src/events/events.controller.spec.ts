import { Test } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { EventType } from './dto/create-event.dto';
import {
  accessProvider,
  alice,
  mockAccess,
  notFound,
  type AccessMock,
} from '../auth/testing';

describe('EventsController', () => {
  let controller: EventsController;
  let access: AccessMock;
  const svc = { list: jest.fn(), get: jest.fn(), create: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    access = mockAccess();
    const module = await Test.createTestingModule({
      controllers: [EventsController],
      providers: [
        { provide: EventsService, useValue: svc },
        accessProvider(access),
      ],
    }).compile();
    controller = module.get(EventsController);
  });

  it('lists only events in the caller’s workspaces', async () => {
    access.workspaceIdsFor.mockResolvedValue(['ws1', 'ws2']);
    svc.list.mockResolvedValue([]);
    await controller.list(alice);
    expect(svc.list).toHaveBeenCalledWith(['ws1', 'ws2']);
  });

  it('checks membership when filtering by workspace', async () => {
    await controller.list(alice, 'ws9');
    expect(access.assertWorkspace).toHaveBeenCalledWith(alice.id, 'ws9');
    expect(svc.list).toHaveBeenCalledWith(['ws9']);
  });

  it('refuses an event outside the caller’s workspaces', async () => {
    access.assertEvent.mockImplementation(notFound);
    await expect(controller.get(alice, 'e1')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(svc.get).not.toHaveBeenCalled();
  });

  it('creates in the default workspace and requires MANAGER', async () => {
    const dto = {
      name: 'Gig',
      type: EventType.CONCERT,
      startAt: '2026-01-01T20:00:00Z',
      endAt: '2026-01-01T23:00:00Z',
    };
    await controller.create(alice, dto);
    expect(access.assertWorkspace).toHaveBeenCalledWith(
      alice.id,
      'ws1',
      'MANAGER',
    );
    expect(svc.create).toHaveBeenCalledWith({ ...dto, workspaceId: 'ws1' });
  });
});
