import { Test } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { WorkspacesController } from './workspaces.controller';
import { WorkspacesService } from './workspaces.service';
import { TeamService } from './team.service';
import {
  accessProvider,
  alice,
  mockAccess,
  type AccessMock,
} from '../auth/testing';

describe('WorkspacesController', () => {
  let controller: WorkspacesController;
  let access: AccessMock;
  const svc = {
    getMembership: jest.fn(),
    upsertMember: jest.fn(),
    listForUser: jest.fn(),
    summary: jest.fn(),
    create: jest.fn(),
  };

  const team = { setRole: jest.fn() };

  beforeEach(async () => {
    jest.resetAllMocks();
    access = mockAccess();
    const module = await Test.createTestingModule({
      controllers: [WorkspacesController],
      providers: [
        { provide: WorkspacesService, useValue: svc },
        { provide: TeamService, useValue: team },
        accessProvider(access),
      ],
    }).compile();
    controller = module.get(WorkspacesController);
  });

  it('lists only the caller’s workspaces', async () => {
    await controller.list(alice);
    expect(svc.listForUser).toHaveBeenCalledWith(alice.id);
  });

  it('makes the creator the owner', async () => {
    await controller.create(alice, { name: 'Acme' });
    expect(svc.create).toHaveBeenCalledWith({ name: 'Acme' }, alice.id);
  });

  it('resolves "me" to the caller', async () => {
    svc.getMembership.mockResolvedValue({ role: 'STAFF' });
    await controller.getMembership(alice, 'ws1', 'me');
    expect(svc.getMembership).toHaveBeenCalledWith('ws1', alice.id);
  });

  it('stops a MANAGER granting MANAGER', async () => {
    access.assertWorkspace.mockResolvedValue('MANAGER');
    await expect(
      controller.upsert(alice, 'ws1', { userId: 'user_bob', role: 'MANAGER' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(svc.upsertMember).not.toHaveBeenCalled();
  });

  it('lets a MANAGER add STAFF', async () => {
    access.assertWorkspace.mockResolvedValue('MANAGER');
    await controller.upsert(alice, 'ws1', {
      userId: 'user_bob',
      role: 'STAFF',
    });
    expect(svc.upsertMember).toHaveBeenCalledWith('ws1', 'user_bob', 'STAFF');
  });

  it('sends role changes for existing members through the team rules', async () => {
    access.assertWorkspace.mockResolvedValue('MANAGER');
    svc.getMembership.mockResolvedValue({ role: 'DIRECTOR' });
    await controller.upsert(alice, 'ws1', {
      userId: 'user_bob',
      role: 'STAFF',
    });
    expect(team.setRole).toHaveBeenCalledWith(
      'ws1',
      'MANAGER',
      'user_bob',
      'STAFF',
    );
    expect(svc.upsertMember).not.toHaveBeenCalled();
  });

  it('404s a workspace the caller is not in', async () => {
    svc.summary.mockResolvedValue(null);
    await expect(controller.get(alice, 'w9')).rejects.toThrow(
      'Workspace not found',
    );
  });
});
