import { Test } from '@nestjs/testing';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';
import { TaskStatusEntity } from '../events/entities/event.entity';
import {
  accessProvider,
  alice,
  mockAccess,
  notFound,
  type AccessMock,
} from '../auth/testing';

describe('TasksController', () => {
  let controller: TasksController;
  let access: AccessMock;
  const svc = { list: jest.fn(), create: jest.fn(), updateStatus: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    access = mockAccess();
    const module = await Test.createTestingModule({
      controllers: [TasksController],
      providers: [
        { provide: TasksService, useValue: svc },
        accessProvider(access),
      ],
    }).compile();
    controller = module.get(TasksController);
  });

  it('lists tasks for members', async () => {
    await controller.list(alice, 'e1');
    expect(access.assertEvent).toHaveBeenCalledWith(alice.id, 'e1');
    expect(svc.list).toHaveBeenCalledWith('e1');
  });

  it('rejects a stage from another event', async () => {
    access.assertStageInEvent.mockImplementation(notFound);
    await expect(
      controller.create(alice, 'e1', { title: 'T', stageId: 'other' } as any),
    ).rejects.toThrow();
    expect(svc.create).not.toHaveBeenCalled();
  });

  it('updates status for members', async () => {
    const dto = { status: TaskStatusEntity.DONE };
    await controller.updateStatus(alice, 'e1', 't1', dto);
    expect(svc.updateStatus).toHaveBeenCalledWith('e1', 't1', dto);
  });
});
