import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Prisma 7: connection URLs live here, not in schema.prisma.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'ts-node prisma/seed.ts',
  },
  datasource: {
    // Optional for `prisma generate`; required for migrate/studio. Migrations
    // prefer a direct (unpooled) connection when the host provides one.
    url: process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? '',
  },
});
