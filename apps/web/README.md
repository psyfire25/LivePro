# LivePro web

The single Next.js 16 app for LivePro: the public landing page, sign-in,
onboarding and every module.

## Routes

| Route | |
| --- | --- |
| `/` | Landing page (public) |
| `/sign-in`, `/sign-up` | Clerk (public) |
| `/workspaces` | Pick a workspace; new users go to onboarding, people with one workspace go straight in |
| `/onboarding` | Name a workspace and choose its modules |
| `/invite/[token]` | Join a workspace from an invite link (signs in first) |
| `/account` | Your profile and Delete my account |
| `/w/[workspaceId]` | Dashboard |
| `/w/[workspaceId]/production` | Events → event (stages, tasks, run of show; edit and delete by role) → timeline |
| `/w/[workspaceId]/staffing` | Roster, shifts (managers edit and delete), staffing requests (leads withdraw) |
| `/w/[workspaceId]/team` | Members, roles, invite links, leave the workspace |
| `/w/[workspaceId]/settings` | Name and currency (Manager+), modules and delete workspace (Director) |
| `/w/[workspaceId]/talent` | Line-up by event: book, confirm and cancel (Manager+); fees hidden below Manager |
| `/w/[workspaceId]/talent/artists` | Artist roster → artist page with riders, contacts and bookings |
| `/w/[workspaceId]/finance` | Totals, every event's net and costs against budget, costs by category (Manager+) |
| `/w/[workspaceId]/finance/entries` | Ledger: add costs and income, mark them paid, filter by event or unpaid, export CSV |
| `/w/[workspaceId]/finance/events/[eventId]` | One event: budget against actual, its entries, and the Traders till's takings |
| `/w/[workspaceId]/traders` | Till (orders queue offline in the browser and sync when back online) |
| `/w/[workspaceId]/traders/kitchen` | Kitchen display: new → preparing → ready, polls every 5 s |
| `/w/[workspaceId]/traders/stock` | Stock levels, restock/waste/adjust (Lead+), add items (Manager+) |
| `/w/[workspaceId]/traders/menu` | Categories, items, prices, allergens and recipes (Manager+) |
| `/w/[workspaceId]/traders/reports` | Takings, payment mix, top sellers and an hourly/daily chart (Manager+) |

`proxy.ts` requires a session for everything except `/`, `/sign-in` and
`/sign-up` (an invite link sends people through sign-in and back). The nav only shows the workspace's modules, and buttons are hidden
below the role the API demands. The API still enforces every check.

## Code layout

- `app/`: routes.
- `src/lib/api.ts`: `useApi()`, the `@livepro/core` client signed with the Clerk session.
- `src/lib/use-async.ts`: a small data-loading hook.
- `src/components/`: page building blocks and the workspace context (`useWorkspace`, `useCan`).
- `src/modules/`: module-specific components.

## Run

```bash
cp .env.example .env.local
pnpm -F web dev          # http://localhost:3000, expects the API on :3333
pnpm -F web test         # vitest
pnpm -F web test:e2e     # playwright
```
