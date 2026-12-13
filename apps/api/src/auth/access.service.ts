import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ModuleName, WorkspaceRole } from '../generated/prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

const RANK: Record<WorkspaceRole, number> = {
  STAFF: 1,
  LEAD: 2,
  MANAGER: 3,
  DIRECTOR: 4,
};

/**
 * Tenant checks. Every read/write of workspace data goes through one of these.
 * Not-a-member and not-found both answer 404 so ids can't be probed.
 */
@Injectable()
export class AccessService {
  constructor(private readonly prisma: PrismaService) {}

  async workspaceIdsFor(userId: string): Promise<string[]> {
    const rows = await this.prisma.workspaceMember.findMany({
      where: { userId },
      select: { workspaceId: true },
    });
    return rows.map((r) => r.workspaceId);
  }

  async assertWorkspace(
    userId: string,
    workspaceId: string,
    minRole: WorkspaceRole = 'STAFF',
  ): Promise<WorkspaceRole> {
    const m = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
      select: { role: true },
    });
    if (!m) throw new NotFoundException('Workspace not found');
    if (RANK[m.role] < RANK[minRole]) {
      throw new ForbiddenException(`Requires ${minRole} role or higher`);
    }
    return m.role;
  }

  /**
   * Like assertWorkspace, and also requires the workspace to have `module`
   * switched on. A missing module answers 404, the same as a missing workspace.
   */
  async assertModule(
    userId: string,
    workspaceId: string,
    module: ModuleName,
    minRole: WorkspaceRole = 'STAFF',
  ): Promise<WorkspaceRole> {
    const role = await this.assertWorkspace(userId, workspaceId, minRole);
    const ent = await this.prisma.moduleEntitlement.findUnique({
      where: { workspaceId_module: { workspaceId, module } },
      select: { status: true },
    });
    if (!ent || ent.status !== 'active') {
      throw new NotFoundException(
        `${module} is not enabled for this workspace`,
      );
    }
    return role;
  }

  /** Checks the caller can access the event's workspace; returns its workspaceId. */
  async assertEvent(
    userId: string,
    eventId: string,
    minRole: WorkspaceRole = 'STAFF',
  ): Promise<string> {
    const ev = await this.prisma.event.findUnique({
      where: { id: eventId },
      select: { workspaceId: true },
    });
    if (!ev || !ev.workspaceId) throw new NotFoundException('Event not found');
    await this.assertWorkspace(userId, ev.workspaceId, minRole);
    return ev.workspaceId;
  }

  async sharesWorkspace(a: string, b: string): Promise<boolean> {
    const count = await this.prisma.workspaceMember.count({
      where: {
        userId: b,
        workspace: { members: { some: { userId: a } } },
      },
    });
    return count > 0;
  }

  /**
   * The workspace to use when a client doesn't name one: the caller's first
   * workspace, or a new one they direct. Lets single-workspace front-ends keep
   * working until they pass workspaceId explicitly.
   */
  async defaultWorkspaceId(userId: string): Promise<string> {
    const m = await this.prisma.workspaceMember.findFirst({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: { workspaceId: true },
    });
    if (m) return m.workspaceId;
    const ws = await this.prisma.workspace.create({
      data: {
        name: 'My workspace',
        members: { create: { userId, role: 'DIRECTOR' } },
        entitlements: { create: [{ module: 'PRODUCTION' }] },
      },
    });
    return ws.id;
  }

  /** Rejects a stageId that belongs to a different event. */
  async assertStageInEvent(eventId: string, stageId?: string | null) {
    if (!stageId) return;
    const stage = await this.prisma.stage.findFirst({
      where: { id: stageId, eventId },
      select: { id: true },
    });
    if (!stage) throw new NotFoundException('Stage not found');
  }
}
