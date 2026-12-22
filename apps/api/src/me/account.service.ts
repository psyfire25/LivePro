import {
  BadGatewayException,
  ConflictException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { FileCleanupService } from '../files/file-cleanup.service';
import { PrismaService } from '../../prisma/prisma.service';
import { TokenVerifierService } from '../auth/token-verifier.service';

export interface DeletionPlan {
  /** Workspaces only you are in: they go with your account. */
  deletes: { id: string; name: string }[];
  /** Workspaces where you're the only director and others remain: hand over first. */
  blockers: { id: string; name: string }[];
}

@Injectable()
export class AccountService {
  private readonly logger = new Logger(AccountService.name);

  constructor(
    private prisma: PrismaService,
    private identity: TokenVerifierService,
    private cleanup: FileCleanupService,
  ) {}

  async plan(userId: string): Promise<DeletionPlan> {
    const mine = await this.prisma.workspaceMember.findMany({
      where: { userId },
      select: {
        role: true,
        workspace: {
          select: {
            id: true,
            name: true,
            members: { select: { userId: true, role: true } },
          },
        },
      },
    });
    const plan: DeletionPlan = { deletes: [], blockers: [] };
    for (const { role, workspace: w } of mine) {
      const others = w.members.filter((m) => m.userId !== userId);
      if (others.length === 0) plan.deletes.push({ id: w.id, name: w.name });
      else if (
        role === 'DIRECTOR' &&
        !others.some((m) => m.role === 'DIRECTOR')
      ) {
        plan.blockers.push({ id: w.id, name: w.name });
      }
    }
    return plan;
  }

  /**
   * Deletes everything that is only yours: your profile, shifts, notifications,
   * memberships and the workspaces no one else is in. Orders you took and
   * finance entries you made stay with their workspace, without your name.
   */
  async delete(userId: string) {
    const plan = await this.plan(userId);
    if (plan.blockers.length) {
      throw new ConflictException({
        message: `You're the only director of ${plan.blockers
          .map((w) => w.name)
          .join(
            ', ',
          )}. Make someone else a director, or delete the workspace, first.`,
        blockers: plan.blockers,
      });
    }
    const ids = plan.deletes.map((w) => w.id);
    await this.prisma.$transaction([
      this.prisma.shift.deleteMany({
        where: { event: { workspaceId: { in: ids } } },
      }),
      this.prisma.workspace.deleteMany({ where: { id: { in: ids } } }),
      this.prisma.workspaceMember.deleteMany({ where: { userId } }),
      this.prisma.invitation.updateMany({
        where: { createdById: userId },
        data: { createdById: null },
      }),
      this.prisma.contractFile.updateMany({
        where: { uploadedById: userId },
        data: { uploadedById: null },
      }),
      this.prisma.user.deleteMany({ where: { id: userId } }),
    ]);
    await this.cleanup.sweep();
    try {
      await this.identity.deleteIdentity(userId);
    } catch (e) {
      this.logger.error(`Clerk delete failed for ${userId}: ${String(e)}`);
      throw new BadGatewayException(
        'Your data has been deleted, but closing your sign-in failed. Please try again.',
      );
    }
  }
}
