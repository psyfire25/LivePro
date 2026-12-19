import {
  BadRequestException,
  ForbiddenException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { WorkspaceRole } from '../generated/prisma/client';

const RANK: Record<WorkspaceRole, number> = {
  STAFF: 1,
  LEAD: 2,
  MANAGER: 3,
  DIRECTOR: 4,
};

/** How long an invite link works for. */
export const INVITE_DAYS = 7;

export const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

/**
 * Who may change whom. Directors can do anything; managers only handle
 * LEAD and STAFF, and can only hand out those roles.
 */
export function assertCanAssign(
  myRole: WorkspaceRole,
  newRole: WorkspaceRole,
  targetRole?: WorkspaceRole,
) {
  if (myRole === 'DIRECTOR') return;
  if (RANK[myRole] < RANK.MANAGER) {
    throw new ForbiddenException('Requires MANAGER role or higher');
  }
  if (RANK[newRole] >= RANK.MANAGER) {
    throw new ForbiddenException('Only directors can grant this role');
  }
  if (targetRole && RANK[targetRole] >= RANK.MANAGER) {
    throw new ForbiddenException(
      'Only directors can change managers and directors',
    );
  }
}

@Injectable()
export class TeamService {
  constructor(private prisma: PrismaService) {}

  async members(workspaceId: string) {
    const rows = await this.prisma.workspaceMember.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'asc' },
      select: { userId: true, role: true, createdAt: true },
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: rows.map((r) => r.userId) } },
      select: { id: true, name: true, email: true },
    });
    const byId = new Map(users.map((u) => [u.id, u]));
    // Placeholder addresses (no Clerk profile was found) are not worth showing.
    const email = (id: string) => {
      const e = byId.get(id)?.email;
      return e && !e.endsWith('@users.invalid') ? e : null;
    };
    return rows.map((r) => ({
      userId: r.userId,
      role: r.role,
      joinedAt: r.createdAt,
      name: byId.get(r.userId)?.name ?? null,
      email: email(r.userId),
    }));
  }

  private async member(workspaceId: string, userId: string) {
    const m = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });
    if (!m) throw new NotFoundException('Member not found');
    return m;
  }

  private async otherDirectors(workspaceId: string, userId: string) {
    return this.prisma.workspaceMember.count({
      where: { workspaceId, role: 'DIRECTOR', userId: { not: userId } },
    });
  }

  /** Change a member's role, keeping at least one director. */
  async setRole(
    workspaceId: string,
    myRole: WorkspaceRole,
    userId: string,
    role: WorkspaceRole,
  ) {
    const target = await this.member(workspaceId, userId);
    assertCanAssign(myRole, role, target.role);
    if (
      target.role === 'DIRECTOR' &&
      role !== 'DIRECTOR' &&
      (await this.otherDirectors(workspaceId, userId)) === 0
    ) {
      throw new BadRequestException(
        'A workspace needs at least one director. Make someone else a director first.',
      );
    }
    return this.prisma.workspaceMember.update({
      where: { id: target.id },
      data: { role },
    });
  }

  /** Remove a member (or yourself), keeping at least one director. */
  async remove(
    workspaceId: string,
    me: { id: string; role: WorkspaceRole },
    userId: string,
  ) {
    const target = await this.member(workspaceId, userId);
    if (userId !== me.id) assertCanAssign(me.role, target.role, target.role);
    if (
      target.role === 'DIRECTOR' &&
      (await this.otherDirectors(workspaceId, userId)) === 0
    ) {
      throw new BadRequestException(
        'A workspace needs at least one director. Make someone else a director, or delete the workspace.',
      );
    }
    await this.prisma.workspaceMember.delete({ where: { id: target.id } });
  }

  async invite(
    workspaceId: string,
    myRole: WorkspaceRole,
    createdById: string,
    role: WorkspaceRole,
    label?: string | null,
  ) {
    assertCanAssign(myRole, role);
    const token = randomBytes(24).toString('base64url');
    const inv = await this.prisma.invitation.create({
      data: {
        workspaceId,
        role,
        label: label?.trim() || null,
        tokenHash: hashToken(token),
        createdById,
        expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000),
      },
      select: { id: true, role: true, label: true, expiresAt: true },
    });
    return { ...inv, token };
  }

  pendingInvites(workspaceId: string) {
    return this.prisma.invitation.findMany({
      where: { workspaceId, acceptedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        role: true,
        label: true,
        expiresAt: true,
        createdAt: true,
      },
    });
  }

  async revoke(workspaceId: string, myRole: WorkspaceRole, id: string) {
    const inv = await this.prisma.invitation.findFirst({
      where: { id, workspaceId },
    });
    if (!inv) throw new NotFoundException('Invite not found');
    assertCanAssign(myRole, inv.role);
    await this.prisma.invitation.delete({ where: { id } });
  }

  private async findByToken(token: string) {
    const inv = await this.prisma.invitation.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { workspace: { select: { id: true, name: true } } },
    });
    if (!inv) throw new NotFoundException('This invite link is not valid');
    return inv;
  }

  /** What the invite is for, so the person can decide before joining. */
  async preview(token: string, userId: string) {
    const inv = await this.findByToken(token);
    const member = await this.prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: { workspaceId: inv.workspaceId, userId },
      },
      select: { role: true },
    });
    const inviter = inv.createdById
      ? await this.prisma.user.findUnique({
          where: { id: inv.createdById },
          select: { name: true, email: true },
        })
      : null;
    return {
      workspace: inv.workspace,
      role: inv.role,
      invitedBy: inviter?.name ?? inviter?.email ?? null,
      expiresAt: inv.expiresAt,
      status: member
        ? ('member' as const)
        : inv.acceptedAt
          ? ('used' as const)
          : inv.expiresAt <= new Date()
            ? ('expired' as const)
            : ('open' as const),
    };
  }

  /** Join the workspace. Each link works once; members already in keep their role. */
  async accept(token: string, userId: string) {
    const inv = await this.findByToken(token);
    const existing = await this.prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: { workspaceId: inv.workspaceId, userId },
      },
    });
    if (existing) return { workspaceId: inv.workspaceId, role: existing.role };
    return this.prisma.$transaction(async (tx) => {
      const claimed = await tx.invitation.updateMany({
        where: { id: inv.id, acceptedAt: null, expiresAt: { gt: new Date() } },
        data: { acceptedAt: new Date(), acceptedById: userId },
      });
      if (claimed.count !== 1) {
        throw new GoneException(
          'This invite link has been used or has expired. Ask for a new one.',
        );
      }
      const m = await tx.workspaceMember.create({
        data: { workspaceId: inv.workspaceId, userId, role: inv.role },
      });
      return { workspaceId: m.workspaceId, role: m.role };
    });
  }
}
