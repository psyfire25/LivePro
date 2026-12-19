import { Controller, Get, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { TeamService } from './team.service';

/** The other end of an invite link, for whoever opens it (signed in). */
@ApiTags('team')
@Controller('invites')
export class InvitesController {
  constructor(private team: TeamService) {}

  @Get(':token')
  preview(@CurrentUser() u: AuthUser, @Param('token') token: string) {
    return this.team.preview(token, u.id);
  }

  @Post(':token/accept')
  accept(@CurrentUser() u: AuthUser, @Param('token') token: string) {
    return this.team.accept(token, u.id);
  }
}
