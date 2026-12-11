import { Test } from '@nestjs/testing';
import { ScheduleController } from './schedule.controller';
import { ScheduleService } from './schedule.service';
import {
  accessProvider,
  alice,
  forbidden,
  mockAccess,
  type AccessMock,
} from '../auth/testing';

describe('ScheduleController', () => {
  let controller: ScheduleController;
  let access: AccessMock;
  const svc = {
    list: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    access = mockAccess();
    const module = await Test.createTestingModule({
      controllers: [ScheduleController],
      providers: [
        { provide: ScheduleService, useValue: svc },
        accessProvider(access),
      ],
    }).compile();
    controller = module.get(ScheduleController);
  });

  it('lists for members', async () => {
    await controller.list(alice, 'e1');
    expect(access.assertEvent).toHaveBeenCalledWith(alice.id, 'e1');
  });

  it.each([
    ['update', (c: ScheduleController) => c.update(alice, 'e1', 'i1', {})],
    ['remove', (c: ScheduleController) => c.remove(alice, 'e1', 'i1')],
  ])('%s needs MANAGER', async (method, call) => {
    access.assertEvent.mockImplementation(forbidden);
    await expect(call(controller)).rejects.toThrow();
    expect(access.assertEvent).toHaveBeenCalledWith(alice.id, 'e1', 'MANAGER');
    expect(svc[method as 'update' | 'remove']).not.toHaveBeenCalled();
  });
});
