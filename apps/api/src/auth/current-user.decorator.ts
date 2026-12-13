import { createParamDecorator, ExecutionContext } from '@nestjs/common';

/** The authenticated caller. `id` is the Clerk user id, which is also `User.id` in Postgres. */
export interface AuthUser {
  id: string;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const req = ctx.switchToHttp().getRequest<{ user?: AuthUser }>();
    return req.user as AuthUser;
  },
);
