# Brick Store Lebanon

One Expo / React Native codebase for **iOS and Android**, a NestJS API + worker, a staff web app, and MySQL 8.
Design spec: `design/` (see `design/screens/*.png`, `design/gallery.html`).
Prices, stock, holds, rewards and illustrations are **demo data** until the store approves real feeds.

```
apps/mobile   Expo Router app (SDK 58)     packages/contracts  zod DTOs, GTIN/money/games engine, demo fixtures
apps/api      NestJS 12 + Prisma 7 + MySQL packages/tokens     design tokens
apps/staff    Vite staff pickup console    tools/              art slicing
```

## Run it locally
    pnpm install
    docker compose up -d db                          # disposable MySQL 8 on tmpfs (data is lost on restart)
    cd apps/api
    cp ../../.env.example .env                       # placeholders only; generate your own keys
    DATABASE_URL=mysql://brick:brick@localhost:3306/brickstore npx prisma migrate deploy
    npx tsx prisma/seed.ts
    npx tsx src/main.ts                              # API on :3000 (and `npx tsx src/worker.ts` for expiry/restock jobs)
    cd ../mobile && npx expo start                   # scan the QR with Expo Go (SDK 58)
    cd ../staff  && pnpm dev                         # staff console on :5173 (set CORS_ORIGINS on the API if the origin differs)

The app is English only (Arabic was removed on request). Push notifications need an EAS project id in `app.json` (`extra.eas.projectId`); without one the toggle shows "Not available in this build".

Mobile with no `EXPO_PUBLIC_API_URL` runs **dev mode only**: fixture prices, fake SMS (code `123456`), a scenario switcher and local game practice.
A release build without `EXPO_PUBLIC_API_URL` throws at startup, and the dev modules are loaded with `require()` inside `__DEV__` so they are not in the release bundle.
Point a device at the API with `EXPO_PUBLIC_API_URL=http://<your-LAN-ip>:3000`.

## Checks
    pnpm typecheck
    pnpm --filter @brick/api test        # needs the MySQL container (uses brickstore_test)
    pnpm --filter @brick/mobile test     # LIVE_API_URL=http://localhost:3000 also runs the contract test against the API

## Try the scan flow
Pick ABC Dbayeh, open Scan and point the camera at `design/DEMO-BARCODE.svg` shown on another screen (EAN-13 2000000422275):
Dbayeh USD 79.00 In stock, Achrafieh Low stock, Verdun Sold out. Or use manual entry with set `42227`.

## What needs your decision before real use
Real SMS provider (the Twilio adapter is off), real price/stock feed (POS adapter), real product photos, an EAS project id (needed for push tokens), legal review of the privacy policy draft, App Store / Play accounts and EAS builds.
Nothing here migrates a real database, sends real SMS or deploys.

## Safety rules
Identifiers are strings; money is integer minor units + currency; unknown price is never 0. No phone numbers, OTPs, pickup codes or tokens in logs.
The API refuses to boot in production with `SMS_PROVIDER=fake` or `PRICE_ADAPTER=fixture`. See `AGENTS.md`.
