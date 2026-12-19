import { Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { createClerkClient, verifyToken } from '@clerk/backend';
import { PrismaService } from '../../prisma/prisma.service';
import { allowedOrigins, isAuthorizedParty } from './origins';

/**
 * Verifies Clerk session tokens and makes sure the caller exists as a local `User`
 * row (id = Clerk user id), so foreign keys from Shift/Notification/etc. work.
 */
@Injectable()
export class TokenVerifierService {
  private readonly logger = new Logger(TokenVerifierService.name);
  private readonly provisioned = new Set<string>();
  private readonly secretKey = process.env.CLERK_SECRET_KEY;
  private readonly jwtKey = process.env.CLERK_JWT_KEY;

  constructor(private readonly prisma: PrismaService) {
    if (!this.secretKey && !this.jwtKey) {
      // Fail closed: without a key no token can be verified, so every request is rejected.
      this.logger.error(
        'CLERK_SECRET_KEY / CLERK_JWT_KEY not set: all authenticated requests will be rejected.',
      );
    }
  }

  /** Returns the Clerk user id for a valid token, otherwise throws 401. */
  async verify(token: string | undefined): Promise<string> {
    if (!token) throw new UnauthorizedException('Missing bearer token');
    if (!this.secretKey && !this.jwtKey) {
      throw new UnauthorizedException('Auth is not configured');
    }
    let userId: string;
    try {
      // azp is checked here rather than via Clerk's authorizedParties option,
      // which also rejects tokens with no azp: native (mobile) sessions have none.
      const payload = await verifyToken(token, {
        secretKey: this.secretKey,
        jwtKey: this.jwtKey,
      });
      if (!isAuthorizedParty(payload.azp, allowedOrigins())) {
        throw new Error('azp not allowed');
      }
      userId = payload.sub;
    } catch {
      throw new UnauthorizedException('Invalid or expired token');
    }
    await this.ensureLocalUser(userId);
    return userId;
  }

  private async ensureLocalUser(userId: string) {
    if (this.provisioned.has(userId)) return;
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!existing) {
      let email = `${userId}@users.invalid`;
      let name: string | undefined;
      if (this.secretKey) {
        try {
          const clerk = createClerkClient({ secretKey: this.secretKey });
          const u = await clerk.users.getUser(userId);
          const primary = u.emailAddresses.find(
            (e) => e.id === u.primaryEmailAddressId,
          );
          email = primary?.emailAddress ?? email;
          name =
            [u.firstName, u.lastName].filter(Boolean).join(' ') || undefined;
        } catch (e) {
          this.logger.warn(
            `Could not load Clerk profile for ${userId}: ${String(e)}`,
          );
        }
      }
      await this.prisma.user.upsert({
        where: { id: userId },
        update: {},
        create: { id: userId, email, name },
      });
    }
    this.provisioned.add(userId);
  }

  /**
   * Closes the person's sign-in at Clerk, after their data here is gone.
   * Returns false when Clerk isn't configured with a secret key (nothing to do).
   */
  async deleteIdentity(userId: string): Promise<boolean> {
    this.provisioned.delete(userId);
    if (!this.secretKey) return false;
    const clerk = createClerkClient({ secretKey: this.secretKey });
    try {
      await clerk.users.deleteUser(userId);
    } catch (e) {
      // Already gone counts as done, so a retry after a partial failure works.
      if ((e as { status?: number }).status !== 404) throw e;
    }
    return true;
  }
}
