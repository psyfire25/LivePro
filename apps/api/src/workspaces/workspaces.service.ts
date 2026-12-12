import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { WorkspaceRole } from '../generated/prisma/client';

@Injectable()
export class WorkspacesService {
  constructor(private prisma: PrismaService) {}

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

  listForUser(userId: string) {
    return this.prisma.workspace.findMany({
      where: { members: { some: { userId } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  /** Creates a workspace with the caller as its DIRECTOR. */
  create(dto: { name: string }, ownerId: string) {
    return this.prisma.workspace.create({
      data: {
        name: dto.name,
        members: { create: { userId: ownerId, role: 'DIRECTOR' } },
      },
    });
  }
}
