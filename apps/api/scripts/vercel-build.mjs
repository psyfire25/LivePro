// Vercel runs `vercel-build` instead of `build` when it exists.
// Production deploys apply pending migrations before building, so the schema
// is ready by the time the new code goes live. Preview deploys don't migrate:
// they often share the production database, and a branch's migration must not
// reach it before the branch is merged.
import { execSync } from 'node:child_process';

const run = (cmd) => execSync(cmd, { stdio: 'inherit' });
const env = process.env.VERCEL_ENV ?? 'development';
const forced = process.env.MIGRATE_ON_BUILD === '1';

if (env === 'production' || forced) {
  if (!process.env.DATABASE_URL && !process.env.DATABASE_URL_UNPOOLED) {
    console.error('DATABASE_URL is not set, so migrations cannot run.');
    process.exit(1);
  }
  console.log(`Applying database migrations (${forced ? 'MIGRATE_ON_BUILD' : env})…`);
  run('prisma migrate deploy');
} else {
  console.log(`Skipping migrations on a ${env} build.`);
}
run('nest build');
