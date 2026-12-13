import { Test } from '@nestjs/testing';
import { StagesController } from './stages.controller';
import { StagesService } from './stages.service';
import {
  accessProvider,
  alice,
  forbidden,
  mockAccess,
  type AccessMock,
} from '../auth/testing';

describe('StagesController', () => {
  let controller: StagesController;
  let access: AccessMock;
  const svc = { list: jest.fn(), create: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    access = mockAccess();
    const module = await Test.createTestingModule({
      controllers: [StagesController],
      providers: [
        { provide: StagesService, useValue: svc },
        accessProvider(access),
      ],
    }).compile();
    controller = module.get(StagesController);
  });

  it('lists stages for members', async () => {
    svc.list.mockResolvedValue([{ id: 's1' }]);
    expect(await controller.list(alice, 'e1')).toEqual([{ id: 's1' }]);
    expect(access.assertEvent).toHaveBeenCalledWith(alice.id, 'e1');
  });

  it('needs MANAGER to create', async () => {
    access.assertEvent.mockImplementation(forbidden);
    await expect(
      controller.create(alice, 'e1', { name: 'Main' }),
    ).rejects.toThrow();
    expect(access.assertEvent).toHaveBeenCalledWith(alice.id, 'e1', 'MANAGER');
    expect(svc.create).not.toHaveBeenCalled();
  });
});
