import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { WorkspacesService } from './workspaces.service';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { UpsertWorkspaceMemberDto } from './dto/upsert-workspace-member.dto';
import { AccessService } from '../auth/access.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';

@ApiTags('workspaces')
@Controller('workspaces')
export class WorkspacesController {
  constructor(
    private svc: WorkspacesService,
    private access: AccessService,
  ) {}

  @Get(':workspaceId/members/:userId')
  async getMembership(
    @CurrentUser() user: AuthUser,
    @Param('workspaceId') ws: string,
    @Param('userId') userId: string,
  ) {
    await this.access.assertWorkspace(user.id, ws);
    const m = await this.svc.getMembership(
      ws,
      userId === 'me' ? user.id : userId,
    );
    if (!m) throw new NotFoundException('Member not found');
    return m;
  }

  /** Add or change a member. Managers can add up to LEAD; only directors grant MANAGER/DIRECTOR. */
  @Post(':workspaceId/members')
  async upsert(
    @CurrentUser() user: AuthUser,
    @Param('workspaceId') ws: string,
    @Body() body: UpsertWorkspaceMemberDto,
  ) {
    const myRole = await this.access.assertWorkspace(user.id, ws, 'MANAGER');
    const elevated = body.role === 'MANAGER' || body.role === 'DIRECTOR';
    if (elevated && myRole !== 'DIRECTOR') {
      throw new ForbiddenException('Only directors can grant this role');
    }
    if (
      body.userId === user.id &&
      myRole === 'DIRECTOR' &&
      body.role !== 'DIRECTOR'
    ) {
      throw new ForbiddenException('Directors cannot demote themselves');
    }
    return this.svc.upsertMember(ws, body.userId, body.role);
  }

  /** One workspace with the caller's role and enabled modules. */
  @Get(':workspaceId')
  async get(@CurrentUser() user: AuthUser, @Param('workspaceId') ws: string) {
    const summary = await this.svc.summary(ws, user.id);
    if (!summary) throw new NotFoundException('Workspace not found');
    return summary;
  }

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.svc.listForUser(user.id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateWorkspaceDto) {
    return this.svc.create(dto, user.id);
  }
}
