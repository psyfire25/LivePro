# LivePro mobile

Expo (SDK 58) app for crew and managers on the move: your shifts, upcoming
events, the run of show and ticking off tasks; and for traders, a till and a
kitchen screen. It talks to the same NestJS API
as the web app through `@livepro/core`.

## Run it

```bash
cp .env.example .env.local   # add your Clerk publishable key
pnpm -F mobile dev           # then press i (iOS simulator), a (Android) or scan the QR code
```

- The API must be reachable from the phone. On the Android emulator use
  `EXPO_PUBLIC_API_URL=http://10.0.2.2:3333`; on a real device use your
  computer's LAN address, and add it to the API's `CORS_ORIGINS` only if you
  also run the web build.
- Sign-in uses Clerk's hosted pages (`useHostedAuth`), so every method enabled
  in the Clerk dashboard works without app changes. In Expo Go the redirect
  falls back to an `exp://` URL; for a dev build run `npx expo prebuild` once
  so the Clerk config plugin registers the native callback.

## Traders till

- Orders go into an outbox stored in SQLite (`expo-sqlite/kv-store`) before
  they are sent, so a sale is never lost to a bad signal. The queue is retried
  when the app comes back to the front and every 15 seconds; the till shows how
  many orders are waiting.
- Order ids are UUIDs made on the phone, and the API's `orders/sync` is
  idempotent, so a retry never creates a second order.
- The queue belongs to the device, per workspace, not to the signed-in person:
  if staff swap on a shared phone, waiting orders are sent under whoever is
  signed in when the signal returns.
- Menus, stock and reports are edited on the web.

## Checks

```bash
pnpm -F mobile check-types
pnpm -F mobile test
pnpm -F mobile export   # full Metro bundle for Android and iOS
```

## Account

The Account screen (top right on the workspace list) has Sign out and Delete
my account, which both app stores require.

## Next

- Accept invite links in the app (today people join on the web, then sign in).
- Push notifications for new shifts (expo-notifications + an API endpoint to
  store device tokens).
- EAS Build/Submit config when you are ready for TestFlight and Play testing.
