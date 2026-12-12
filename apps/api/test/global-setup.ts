import { execSync } from 'child_process';
import path from 'path';
import dotenv from 'dotenv';

export default async function globalSetup() {
  // Load environment variables from the app's .env so Prisma has DATABASE_URL
  dotenv.config({ path: path.resolve(__dirname, '../.env') });

  // Apply the real migrations (not db push) so a broken migration fails the tests
  try {
    console.log('Running `prisma migrate deploy` on the test database...');
    execSync('npx prisma migrate deploy', {
      stdio: 'inherit',
      cwd: path.resolve(__dirname, '..'),
      env: process.env,
    });
  } catch (err) {
    console.error('Failed to apply migrations:', err);
    throw err;
  }
}
