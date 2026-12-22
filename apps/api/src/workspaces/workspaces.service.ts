import { Injectable } from '@nestjs/common';
import { FileCleanupService } from '../files/file-cleanup.service';
import { PrismaService } from '../../prisma/prisma.service';
import { ModuleName, WorkspaceRole } from '../generated/prisma/client';

/** What a client needs to render a workspace: who I am in it and what's switched on. */
export interface WorkspaceSummary {
  id: string;
  name: string;
  role: WorkspaceRole;
  modules: ModuleName[];
  /** ISO 4217 code for money shown in this workspace. */
  currency: string;
}

const SUMMARY_SELECT = {
  role: true,
  workspace: {
    select: {
      id: true,
      name: true,
      currency: true,
      entitlements: { where: { status: 'active' }, select: { module: true } },
    },
  },
} as const;

type MemberRow = {
  role: WorkspaceRole;
  workspace: {
    id: string;
    name: string;
    currency: string;
    entitlements: { module: ModuleName }[];
  };
};

const toSummary = (m: MemberRow): WorkspaceSummary => ({
  id: m.workspace.id,
  name: m.workspace.name,
  role: m.role,
  modules: m.workspace.entitlements.map((e) => e.module),
  currency: m.workspace.currency,
});

@Injectable()
export class WorkspacesService {
  constructor(
    private prisma: PrismaService,
    private cleanup: FileCleanupService,
  ) {}

  getMembership(workspaceId: string, userId: string) {
    return this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
  }

  upsertMember(workspaceId: string, userId: string, role: WorkspaceRole) {
    return this.prisma.workspaceMember.upsert({
      where: { workspaceId_userId: { workspaceId, userId } },
      update: { role },
      create: { workspaceId, userId, role },
    });
  }

  async listForUser(userId: string): Promise<WorkspaceSummary[]> {
    const rows = await this.prisma.workspaceMember.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: SUMMARY_SELECT,
    });
    return rows.map(toSummary);
  }

  async summary(
    workspaceId: string,
    userId: string,
  ): Promise<WorkspaceSummary | null> {
    const row = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
      select: SUMMARY_SELECT,
    });
    return row ? toSummary(row) : null;
  }

  /** Creates a workspace with the caller as its DIRECTOR and the chosen modules on. */
  async create(
    dto: { name: string; modules?: ModuleName[] },
    ownerId: string,
  ): Promise<WorkspaceSummary> {
    const modules = dto.modules?.length ? dto.modules : [ModuleName.PRODUCTION];
    const ws = await this.prisma.workspace.create({
      data: {
        name: dto.name,
        members: { create: { userId: ownerId, role: 'DIRECTOR' } },
        entitlements: { create: modules.map((module) => ({ module })) },
      },
    });
    return {
      id: ws.id,
      name: ws.name,
      role: 'DIRECTOR',
      modules,
      currency: ws.currency,
    };
  }

  async update(
    workspaceId: string,
    userId: string,
    dto: { name?: string; currency?: string },
  ): Promise<WorkspaceSummary> {
    await this.prisma.workspace.update({
      where: { id: workspaceId },
      data: { name: dto.name?.trim(), currency: dto.currency },
    });
    return (await this.summary(workspaceId, userId))!;
  }

  /**
   * Switch modules on and off. Switching one off keeps its data, so turning
   * it back on brings everything back.
   */
  async setModules(
    workspaceId: string,
    userId: string,
    modules: ModuleName[],
  ): Promise<WorkspaceSummary> {
    await this.prisma.$transaction([
      this.prisma.moduleEntitlement.updateMany({
        where: { workspaceId, module: { notIn: modules } },
        data: { status: 'canceled' },
      }),
      ...modules.map((module) =>
        this.prisma.moduleEntitlement.upsert({
          where: { workspaceId_module: { workspaceId, module } },
          update: { status: 'active' },
          create: { workspaceId, module },
        }),
      ),
    ]);
    return (await this.summary(workspaceId, userId))!;
  }

  /** Deletes the workspace and everything in it, including its event shifts. */
  async remove(workspaceId: string) {
    await this.prisma.$transaction([
      this.prisma.shift.deleteMany({ where: { event: { workspaceId } } }),
      this.prisma.workspace.delete({ where: { id: workspaceId } }),
    ]);
    await this.cleanup.sweep();
  }
}
