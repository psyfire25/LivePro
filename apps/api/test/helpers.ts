import {
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { TokenVerifierService } from '../src/auth/token-verifier.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Boots the real app against the test DB, with Clerk swapped out:
 * the bearer token *is* the user id ("Bearer user_alice").
 */
export async function createTestApp(): Promise<{
  app: INestApplication;
  prisma: PrismaService;
  /** Ids whose Clerk sign-in the app asked to delete. */
  deletedIdentities: string[];
}> {
  // Assigned once the module is built; the fake verifier below closes over it.
  // eslint-disable-next-line prefer-const
  let prisma!: PrismaService;
  const fakeVerifier = {
    async verify(token?: string) {
      if (!token) throw new UnauthorizedException();
      await prisma.user.upsert({
        where: { id: token },
        update: {},
        create: { id: token, email: `${token}@test.local` },
      });
      return token;
    },
    deleted: [] as string[],
    async deleteIdentity(userId: string) {
      fakeVerifier.deleted.push(userId);
      return true;
    },
  };
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(TokenVerifierService)
    .useValue(fakeVerifier)
    .compile();
  prisma = moduleRef.get(PrismaService);
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();
  return { app, prisma, deletedIdentities: fakeVerifier.deleted };
}

export const as = (userId: string) => ({ Authorization: `Bearer ${userId}` });

/** Unique ids per run so tests don't collide on a reused database. */
export const uid = (name: string) =>
  `user_${name}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
