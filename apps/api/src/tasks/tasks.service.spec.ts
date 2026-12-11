import { Test, TestingModule } from '@nestjs/testing';
import type { UpdateTaskStatusDto } from './dto/update-task-status.dto';
import { TasksService } from './tasks.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('TasksService', () => {
  let service: TasksService;
  let prisma: PrismaService;

  const mockPrismaService = {
    task: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TasksService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<TasksService>(TasksService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('list', () => {
    it('should return an array of tasks', async () => {
      const result = [{ id: '1', title: 'Test Task' }];
      jest.spyOn(prisma.task, 'findMany').mockResolvedValue(result as any);

      expect(await service.list('event-1')).toBe(result);
    });
  });

  describe('create', () => {
    it('should create a new task', async () => {
      const dto = { title: 'New Task', description: 'Test Description' };
      const result = { id: '1', ...dto };
      jest.spyOn(prisma.task, 'create').mockResolvedValue(result as any);

      expect(await service.create('event-1', dto)).toBe(result);
    });
  });

  describe('updateStatus', () => {
    it('should update task status', async () => {
      const dto = { status: 'DONE' as UpdateTaskStatusDto['status'] };
      const existingTask = {
        id: 'task-1',
        eventId: 'event-1',
        title: 'Test Task',
        status: 'PENDING',
      };
      const result = {
        id: 'task-1',
        eventId: 'event-1',
        title: 'Test Task',
        status: 'DONE',
      };
      jest
        .spyOn(prisma.task, 'findFirst')
        .mockResolvedValue(existingTask as any);
      jest.spyOn(prisma.task, 'update').mockResolvedValue(result as any);

      expect(await service.updateStatus('event-1', 'task-1', dto)).toBe(result);
    });
  });
});
