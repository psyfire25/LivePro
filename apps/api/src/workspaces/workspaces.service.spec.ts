import { Test, TestingModule } from '@nestjs/testing';
import { WorkspacesService } from './workspaces.service';
import { FileCleanupService } from '../files/file-cleanup.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('WorkspacesService', () => {
  let service: WorkspacesService;
  let prisma: PrismaService;

  const mockPrismaService = {
    workspace: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    workspaceMember: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        WorkspacesService,
        { provide: FileCleanupService, useValue: { sweep: jest.fn() } },
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<WorkspacesService>(WorkspacesService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('listForUser', () => {
    it('flattens memberships into summaries with active modules', async () => {
      (prisma.workspaceMember.findMany as jest.Mock).mockResolvedValue([
        {
          role: 'MANAGER',
          workspace: {
            id: 'w1',
            name: 'Acme',
            entitlements: [{ module: 'PRODUCTION' }],
          },
        },
      ]);
      expect(await service.listForUser('u1')).toEqual([
        { id: 'w1', name: 'Acme', role: 'MANAGER', modules: ['PRODUCTION'] },
      ]);
    });
  });

  describe('create', () => {
    it('makes the owner DIRECTOR and enables PRODUCTION by default', async () => {
      (prisma.workspace.create as jest.Mock).mockResolvedValue({
        id: 'w1',
        name: 'New',
      });
      expect(await service.create({ name: 'New' }, 'u1')).toEqual({
        id: 'w1',
        name: 'New',
        role: 'DIRECTOR',
        modules: ['PRODUCTION'],
      });
      expect(prisma.workspace.create).toHaveBeenCalledWith({
        data: {
          name: 'New',
          members: { create: { userId: 'u1', role: 'DIRECTOR' } },
          entitlements: { create: [{ module: 'PRODUCTION' }] },
        },
      });
    });

    it('enables the chosen modules', async () => {
      (prisma.workspace.create as jest.Mock).mockResolvedValue({
        id: 'w2',
        name: 'Stall',
      });
      const res = await service.create(
        { name: 'Stall', modules: ['TRADERS'] as any },
        'u1',
      );
      expect(res.modules).toEqual(['TRADERS']);
    });
  });
});
