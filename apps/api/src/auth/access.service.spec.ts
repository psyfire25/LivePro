import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AccessService } from './access.service';

describe('AccessService', () => {
  const prisma = {
    workspaceMember: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
    },
    event: { findUnique: jest.fn() },
    stage: { findFirst: jest.fn() },
    workspace: { create: jest.fn() },
  };
  const access = new AccessService(prisma as any);

  beforeEach(() => jest.resetAllMocks());

  it('404s for non-members', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue(null);
    await expect(access.assertWorkspace('u', 'ws')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('403s when the role is too low', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue({ role: 'LEAD' });
    await expect(
      access.assertWorkspace('u', 'ws', 'MANAGER'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('accepts a higher role', async () => {
    prisma.workspaceMember.findUnique.mockResolvedValue({ role: 'DIRECTOR' });
    await expect(access.assertWorkspace('u', 'ws', 'MANAGER')).resolves.toBe(
      'DIRECTOR',
    );
  });

  it('treats events with no workspace as not found', async () => {
    prisma.event.findUnique.mockResolvedValue({ workspaceId: null });
    await expect(access.assertEvent('u', 'e')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('creates a directed workspace when the user has none', async () => {
    prisma.workspaceMember.findFirst.mockResolvedValue(null);
    prisma.workspace.create.mockResolvedValue({ id: 'new' });
    await expect(access.defaultWorkspaceId('u')).resolves.toBe('new');
    expect(prisma.workspace.create).toHaveBeenCalledWith({
      data: {
        name: 'My workspace',
        members: { create: { userId: 'u', role: 'DIRECTOR' } },
        entitlements: { create: [{ module: 'PRODUCTION' }] },
      },
    });
  });
});
