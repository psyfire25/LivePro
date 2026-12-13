import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ClerkAuthGuard } from './auth.guard';
import type { TokenVerifierService } from './token-verifier.service';

function ctx(headers: Record<string, string>, req: any = { headers }) {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

describe('ClerkAuthGuard', () => {
  const verifier = {
    verify: jest.fn(),
  } as unknown as jest.Mocked<TokenVerifierService>;
  const reflector = new Reflector();
  const guard = new ClerkAuthGuard(reflector, verifier);

  beforeEach(() => jest.resetAllMocks());

  it('attaches the verified user', async () => {
    verifier.verify.mockResolvedValue('user_alice');
    const req = { headers: { authorization: 'Bearer tok' } } as any;
    await expect(guard.canActivate(ctx({}, req))).resolves.toBe(true);
    expect(verifier.verify).toHaveBeenCalledWith('tok');
    expect(req.user).toEqual({ id: 'user_alice' });
  });

  it('rejects when verification fails', async () => {
    verifier.verify.mockRejectedValue(new UnauthorizedException());
    await expect(guard.canActivate(ctx({}))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(verifier.verify).toHaveBeenCalledWith(undefined);
  });

  it('skips @Public routes', async () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(true);
    await expect(guard.canActivate(ctx({}))).resolves.toBe(true);
    expect(verifier.verify).not.toHaveBeenCalled();
  });
});
