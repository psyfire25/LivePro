import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { AccessService } from './access.service';
import type { AuthUser } from './current-user.decorator';

export const alice: AuthUser = { id: 'user_alice' };

/** AccessService double: allows everything unless a test overrides a method. */
export function mockAccess() {
  return {
    workspaceIdsFor: jest.fn().mockResolvedValue(['ws1']),
    assertWorkspace: jest.fn().mockResolvedValue('DIRECTOR'),
    assertEvent: jest.fn().mockResolvedValue('ws1'),
    assertStageInEvent: jest.fn().mockResolvedValue(undefined),
    sharesWorkspace: jest.fn().mockResolvedValue(true),
    defaultWorkspaceId: jest.fn().mockResolvedValue('ws1'),
  };
}
export type AccessMock = ReturnType<typeof mockAccess>;
export const accessProvider = (m: AccessMock) => ({
  provide: AccessService,
  useValue: m,
});

export const notFound = () => Promise.reject(new NotFoundException());
export const forbidden = () => Promise.reject(new ForbiddenException());
