# LivePro

Software for running live events. One workspace covers production (events,
stages, run of show, tasks), staffing (crew, shifts, requests), talent (artists,
riders and bookings), finance (costs, income and budgets per event) and traders (point of sale, kitchen display, stock and sales reports for the
food and drink businesses trading at events). It runs on the web and on iOS and Android.

## What's in the repo

```
apps/
  api/      NestJS 11 + Prisma 7 + Postgres. The only backend; owns all data and permissions.
  web/      Next.js 16 app: landing page, onboarding and every module, scoped per workspace.
  mobile/   Expo (SDK 58) app: shifts, events, run of show, tasks, and an offline till and kitchen screen for traders.
packages/
  core/     Typed API client and shared types, used by web and mobile.
  ui/       Shared React components and the light/dark theme tokens (--lp-*).
  motion/   Small animation helpers.
  eslint-config, typescript-config, tailwind-config, test-config
docs/       Project review and decisions.
```

Auth is Clerk. The web and mobile apps send the Clerk session token to the API,
which verifies it, creates a local user on first sight, and checks workspace
membership and role (Staff < Lead < Manager < Director) on every request.

## Getting started

Requirements: Node 22.13+ (24 recommended), pnpm 10 (`corepack enable`), Postgres 16+.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env      # DATABASE_URL, CLERK_SECRET_KEY
cp apps/web/.env.example apps/web/.env.local # Clerk publishable key, API URL
pnpm db:migrate                              # apply migrations to your database
pnpm dev                                     # API on :3333, web on :3000
```

Mobile: see [apps/mobile/README.md](apps/mobile/README.md).

### With Docker

```bash
cp .env.example .env    # Clerk keys
docker compose up --build
```

This starts Postgres, the API (migrations run on start) and the web app on
http://localhost:3000.

## Everyday commands

| Command | What it does |
| --- | --- |
| `pnpm dev` | API and web in watch mode |
| `pnpm check-types` | TypeScript across the repo |
| `pnpm lint` | ESLint across the repo |
| `pnpm test` | Unit tests (Jest for API and mobile, Vitest elsewhere) |
| `pnpm test:integration` | API tests against a real Postgres (`DATABASE_URL`) |
| `pnpm -F web test:e2e` | Playwright against the web app |
| `pnpm db:migrate` | Create/apply a migration after editing `apps/api/prisma/schema.prisma` |
| `pnpm db:studio` | Browse the database |

CI (`.github/workflows/ci.yml`) runs all of the above, bundles the mobile app
and builds both Docker images.

## Deploying

- **API**: on Vercel, production builds run `prisma migrate deploy` first
  (`apps/api/scripts/vercel-build.mjs`; previews skip it). Or `dockerfile.api`,
  which runs it before starting.
  It needs `DATABASE_URL`, `CLERK_SECRET_KEY` and `CORS_ORIGINS`, the web
  app's origin(s). `fly.toml` is set up for Fly.io.
- **Web**: `dockerfile.web` (Next standalone output), or any Next.js host such as
  Vercel. `NEXT_PUBLIC_*` values are baked in at build time; `CLERK_SECRET_KEY`
  is read at runtime.
- **Mobile**: EAS Build when you're ready for TestFlight and Play testing.

## Status

See [docs/REVIEW-2026-12.md](docs/REVIEW-2026-12.md) for the review, the
decisions made since, and what's next.
