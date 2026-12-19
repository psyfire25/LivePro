import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { WorkspacesService } from './workspaces.service';
import { assertCanAssign, TeamService } from './team.service';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';
import { UpsertWorkspaceMemberDto } from './dto/upsert-workspace-member.dto';
import { SetModulesDto, UpdateWorkspaceDto } from './dto/update-workspace.dto';
import { AccessService } from '../auth/access.service';
import { CurrentUser, type AuthUser } from '../auth/current-user.decorator';

@ApiTags('workspaces')
@Controller('workspaces')
export class WorkspacesController {
  constructor(
    private svc: WorkspacesService,
    private team: TeamService,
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

  /** Add a member by Clerk user id, or change their role. Same rules as the team endpoints. */
  @Post(':workspaceId/members')
  async upsert(
    @CurrentUser() user: AuthUser,
    @Param('workspaceId') ws: string,
    @Body() body: UpsertWorkspaceMemberDto,
  ) {
    const myRole = await this.access.assertWorkspace(user.id, ws, 'MANAGER');
    const existing = await this.svc.getMembership(ws, body.userId);
    if (existing) return this.team.setRole(ws, myRole, body.userId, body.role);
    assertCanAssign(myRole, body.role);
    return this.svc.upsertMember(ws, body.userId, body.role);
  }

  /** One workspace with the caller's role and enabled modules. */
  @Get(':workspaceId')
  async get(@CurrentUser() user: AuthUser, @Param('workspaceId') ws: string) {
    const summary = await this.svc.summary(ws, user.id);
    if (!summary) throw new NotFoundException('Workspace not found');
    return summary;
  }

  /** Rename or change the currency. Managers and up. */
  @Patch(':workspaceId')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('workspaceId') ws: string,
    @Body() dto: UpdateWorkspaceDto,
  ) {
    await this.access.assertWorkspace(user.id, ws, 'MANAGER');
    return this.svc.update(ws, user.id, dto);
  }

  /** The full list of modules to have on. Directors only. */
  @Put(':workspaceId/modules')
  async setModules(
    @CurrentUser() user: AuthUser,
    @Param('workspaceId') ws: string,
    @Body() dto: SetModulesDto,
  ) {
    await this.access.assertWorkspace(user.id, ws, 'DIRECTOR');
    return this.svc.setModules(ws, user.id, dto.modules);
  }

  /** Delete the workspace and all its data. Directors only. */
  @Delete(':workspaceId')
  @HttpCode(204)
  async remove(
    @CurrentUser() user: AuthUser,
    @Param('workspaceId') ws: string,
  ) {
    await this.access.assertWorkspace(user.id, ws, 'DIRECTOR');
    await this.svc.remove(ws);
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
