import { Controller, Delete, Get, HttpCode } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../../prisma/prisma.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { AccountService } from './account.service';

@ApiTags('me')
@Controller('me')
export class MeController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly account: AccountService,
  ) {}

  /** The signed-in user's profile (created on first request from Clerk). */
  @Get()
  me(@CurrentUser() user: AuthUser) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { id: true, email: true, name: true },
    });
  }

  /** What deleting your account would do, so the app can warn first. */
  @Get('deletion')
  deletionPlan(@CurrentUser() user: AuthUser) {
    return this.account.plan(user.id);
  }

  /** Deletes your account and data here and your Clerk sign-in. */
  @Delete()
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser) {
    await this.account.delete(user.id);
  }
}
