import {
  INestApplication,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { TokenVerifierService } from '../src/auth/token-verifier.service';
import { StorageService } from '../src/files/storage.service';
import { PrismaService } from '../prisma/prisma.service';

/** Stands in for Vercel Blob: tests put sizes in `stored` to "upload". */
export class FakeStorage {
  configured = true;
  failDeletes = false;
  stored = new Map<string, number>();
  /** The path the last upload link was for. */
  lastPath = '';

  async uploadUrl(pathname: string, contentType: string) {
    this.lastPath = pathname;
    return {
      url: `https://blob.test/${pathname}`,
      headers: { 'x-content-type': contentType },
    };
  }
  async size(pathname: string) {
    return this.stored.get(pathname) ?? null;
  }
  async downloadUrl(pathname: string) {
    return `https://blob.test/${pathname}?signed`;
  }
  async remove(pathnames: string[]) {
    if (this.failDeletes) throw new Error('storage is down');
    for (const p of pathnames) this.stored.delete(p);
  }
}

/**
 * Boots the real app against the test DB, with Clerk swapped out:
 * the bearer token *is* the user id ("Bearer user_alice").
 */
export async function createTestApp(): Promise<{
  app: INestApplication;
  prisma: PrismaService;
  /** Ids whose Clerk sign-in the app asked to delete. */
  deletedIdentities: string[];
  storage: FakeStorage;
}> {
  // Assigned once the module is built; the fake verifier below closes over it.
  // eslint-disable-next-line prefer-const
  let prisma!: PrismaService;
  const storage = new FakeStorage();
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
    .overrideProvider(StorageService)
    .useValue(storage)
    .compile();
  prisma = moduleRef.get(PrismaService);
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  await app.init();
  return { app, prisma, deletedIdentities: fakeVerifier.deleted, storage };
}

export const as = (userId: string) => ({ Authorization: `Bearer ${userId}` });

/** Unique ids per run so tests don't collide on a reused database. */
export const uid = (name: string) =>
  `user_${name}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
