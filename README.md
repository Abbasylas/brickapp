# Brick Store Lebanon

Native iOS + Android app (Expo / React Native), NestJS API, MySQL. Design spec lives in `design/`.
All prices, stock, holds, rewards and illustrations are **demo fixtures** until the store approves real data.

```
apps/mobile   Expo Router app          packages/contracts  shared zod DTOs, GTIN/money utils, fixtures
apps/api      NestJS API + worker      packages/tokens     design tokens
apps/staff    staff web app (later)    tools/              art slicing
```

## Setup
    nvm use            # Node 24 (>=22.18)
    pnpm install
    cp .env.example .env
    pnpm test && pnpm typecheck

Database work uses a **disposable local MySQL 8 only**. Nothing is applied to a real database, no real SMS is sent, nothing is deployed.
