# LivePro API

NestJS 11 service that owns all LivePro data and permissions. The web and
mobile apps both talk to it through `@livepro/core`.

- **Database**: Postgres via Prisma 7 (`prisma-client` generator into
  `src/generated/prisma`, `@prisma/adapter-pg` driver). Config is in `prisma.config.ts`.
- **Auth**: every route needs a Clerk session token (`Authorization: Bearer …`)
  unless it is marked `@Public()`. `ClerkAuthGuard` verifies the token. Browser
  tokens must come from an origin in `CORS_ORIGINS`; native-app tokens carry
  no origin and are accepted. The guard creates the local `User`
  (id = Clerk user id) on first sight.
- **Tenancy**: `AccessService` checks workspace membership and role
  (Staff < Lead < Manager < Director) for each request. Anything outside your
  workspaces returns 404.
- **Docs**: Swagger UI at `/docs` outside production (or with `ENABLE_SWAGGER=true`).

## Modules

| Module | Routes |
| --- | --- |
| me | `GET /me` |
| workspaces | list, get, create (with modules), rename and currency (`PATCH`, managers), modules (`PUT :id/modules`, directors), delete (directors); `POST /workspaces/sample` builds a workspace full of sample data for the caller (one each; asking again returns it) |
| events | list, get, create; managers edit (`PATCH`), directors delete (unpaid fees and event shifts go with it; paid history stays) |
| stages, tasks, schedule | nested under `/events/:eventId`; managers edit and delete stages and run-of-show items, leads edit and delete tasks |
| team | `GET/PATCH/DELETE /workspaces/:id/members[/:userId]` (anyone can leave with `me`; a workspace always keeps a director), invite links at `/workspaces/:id/invites` (managers invite staff and leads, directors anyone; single use, 7 days, only a hash is stored), and `GET /invites/:token`, `POST /invites/:token/accept` |
| staffing | roster, shifts (managers edit and delete event shifts; your own personal shifts are yours), staffing requests (leads create and withdraw; managers approve or decline with `PATCH /staffing/requests/:id/status`) |
| notifications | in-app notifications, web push and a socket.io gateway |
| traders | under `/workspaces/:workspaceId/traders`, needs the TRADERS module: settings (currency), menu categories and items with recipes, stock and stock movements, orders (create, idempotent `orders/sync`, kitchen status) and `reports/sales` |
| talent | under `/workspaces/:workspaceId/talent`, needs the TALENT module: artists and bookings. Everyone sees the line-up; managers make changes and see fees and contact details. A confirmed booking with set times makes a PERFORMANCE slot on the run of show (which can only be changed through the booking), and a confirmed fee makes an unpaid TALENT cost in Finance |
| finance | under `/workspaces/:workspaceId/finance`, needs the FINANCE module and Manager+: `entries` (costs and income; artist fees can only be marked paid), `events/:eventId/budget` (PUT replaces), `events/:eventId` (budget against actual, plus Traders takings during the event) and `overview` |

## Develop

```bash
cp .env.example .env
pnpm db:migrate        # prisma migrate dev: applies migrations, creates new ones from schema changes
pnpm db:seed           # optional demo data
pnpm -F api dev        # http://localhost:3333
```

Changing the schema: edit `prisma/schema.prisma`, run `pnpm db:migrate` and
give the migration a name, then commit the new folder in `prisma/migrations`.
Production applies migrations with `prisma migrate deploy`:

- **Vercel:** the `vercel-build` script runs `prisma migrate deploy` before
  `nest build` on production deploys only. Preview deploys skip it, because
  they often share the production database and a branch's migration must not
  reach it before merge. Set `MIGRATE_ON_BUILD=1` on an environment that has
  its own database to migrate there too. If your host gives a direct
  connection as `DATABASE_URL_UNPOOLED` (Neon does), migrations use it.
- **Docker:** `dockerfile.api` runs it when the container starts.
- **By hand:** `DATABASE_URL=… pnpm -F api db:deploy`.

Migrations only ever add to the schema; never edit one that has shipped.

## Test

```bash
pnpm -F api test                                    # unit tests (mocked Prisma)
DATABASE_URL=postgresql://… pnpm -F api test:integration   # real Postgres; migrations applied first
```

Integration tests replace Clerk with a fake verifier where the bearer token is
the user id (`test/helpers.ts`), so they can test cross-tenant access with no
network.

## Environment

See `.env.example`. In production `DATABASE_URL`, `CLERK_SECRET_KEY` (or
`CLERK_JWT_KEY`) and `CORS_ORIGINS` are required.
