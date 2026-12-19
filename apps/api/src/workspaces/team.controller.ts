import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AccessService } from '../auth/access.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';
import { CreateInviteDto, SetRoleDto } from './dto/team.dto';
import { TeamService } from './team.service';

@ApiTags('team')
@Controller('workspaces/:workspaceId')
export class TeamController {
  constructor(
    private team: TeamService,
    private access: AccessService,
  ) {}

  @Get('members')
  async members(@CurrentUser() u: AuthUser, @Param('workspaceId') ws: string) {
    await this.access.assertWorkspace(u.id, ws);
    return this.team.members(ws);
  }

  @Patch('members/:userId')
  async setRole(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') ws: string,
    @Param('userId') userId: string,
    @Body() dto: SetRoleDto,
  ) {
    const role = await this.access.assertWorkspace(u.id, ws, 'MANAGER');
    return this.team.setRole(ws, role, userId, dto.role);
  }

  /** Remove a member, or leave the workspace with your own id (or "me"). */
  @Delete('members/:userId')
  @HttpCode(204)
  async remove(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') ws: string,
    @Param('userId') userId: string,
  ) {
    const target = userId === 'me' ? u.id : userId;
    const role = await this.access.assertWorkspace(
      u.id,
      ws,
      target === u.id ? 'STAFF' : 'MANAGER',
    );
    await this.team.remove(ws, { id: u.id, role }, target);
  }

  @Get('invites')
  async invites(@CurrentUser() u: AuthUser, @Param('workspaceId') ws: string) {
    await this.access.assertWorkspace(u.id, ws, 'MANAGER');
    return this.team.pendingInvites(ws);
  }

  /** Make a join link. The token comes back once and is not stored. */
  @Post('invites')
  async invite(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') ws: string,
    @Body() dto: CreateInviteDto,
  ) {
    const role = await this.access.assertWorkspace(u.id, ws, 'MANAGER');
    return this.team.invite(ws, role, u.id, dto.role, dto.label);
  }

  @Delete('invites/:id')
  @HttpCode(204)
  async revoke(
    @CurrentUser() u: AuthUser,
    @Param('workspaceId') ws: string,
    @Param('id') id: string,
  ) {
    const role = await this.access.assertWorkspace(u.id, ws, 'MANAGER');
    await this.team.revoke(ws, role, id);
  }
}
