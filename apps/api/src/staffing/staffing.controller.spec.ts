import { Test } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { StaffingController } from './staffing.controller';
import { StaffingService } from './staffing.service';
import {
  accessProvider,
  alice,
  mockAccess,
  notFound,
  type AccessMock,
} from '../auth/testing';

describe('StaffingController', () => {
  let controller: StaffingController;
  let access: AccessMock;
  const svc = {
    getRoster: jest.fn(),
    getShifts: jest.fn(),
    createShift: jest.fn(),
    getRequests: jest.fn(),
    createRequest: jest.fn(),
  };
  const shift = {
    userId: 'user_bob',
    startAt: '2026-01-01T10:00:00Z',
    endAt: '2026-01-01T18:00:00Z',
    role: 'Bar',
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    access = mockAccess();
    const module = await Test.createTestingModule({
      controllers: [StaffingController],
      providers: [
        { provide: StaffingService, useValue: svc },
        accessProvider(access),
      ],
    }).compile();
    controller = module.get(StaffingController);
  });

  it('scopes the roster to the caller’s workspaces', async () => {
    await controller.getRoster(alice);
    expect(svc.getRoster).toHaveBeenCalledWith(['ws1']);
  });

  it('refuses a shift for someone else without an event', async () => {
    await expect(controller.createShift(alice, shift)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('needs MANAGER and a workspace member to roster someone', async () => {
    await controller.createShift(alice, { ...shift, eventId: 'e1' });
    expect(access.assertEvent).toHaveBeenCalledWith(alice.id, 'e1', 'MANAGER');
    expect(access.assertWorkspace).toHaveBeenCalledWith('user_bob', 'ws1');
    expect(svc.createShift).toHaveBeenCalled();
  });

  it('refuses to roster a non-member', async () => {
    access.assertWorkspace.mockImplementation(notFound);
    await expect(
      controller.createShift(alice, { ...shift, eventId: 'e1' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('forces new requests to PENDING', async () => {
    await controller.createRequest(alice, {
      eventId: 'e1',
      role: 'Bar',
      quantity: 2,
      status: 'APPROVED',
    });
    expect(svc.createRequest).toHaveBeenCalledWith(
      expect.objectContaining({ status: undefined }),
    );
  });
});
