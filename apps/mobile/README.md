# LivePro mobile

Expo (SDK 58) app for crew and managers on the move: your shifts, upcoming
events, the run of show and ticking off tasks. It talks to the same NestJS API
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

## Checks

```bash
pnpm -F mobile check-types
pnpm -F mobile test
pnpm -F mobile export --platform android --platform ios   # full Metro bundle
```

## Next

- Push notifications for new shifts (expo-notifications + an API endpoint to
  store device tokens).
- Traders point-of-sale screens once Traders moves into the API (Phase 2).
- EAS Build/Submit config when you are ready for TestFlight and Play testing.
