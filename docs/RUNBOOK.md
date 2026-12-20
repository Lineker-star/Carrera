# Runbook

Operational procedures. Filled in as systems come online (full version in Phase 9).

## Local development (Windows PowerShell)

1. `corepack enable` · `pnpm install`
2. Copy `.env.example` → `.env.local` and fill values.
3. `pnpm dev` → http://localhost:3000 (redirects to `/fr`).
4. Database: `pnpm db:start` (needs Docker). Without Docker, link the **staging** Supabase project (`supabase link`) and use `supabase db push`. Never push untested migrations to production.

## Verification

`pnpm typecheck && pnpm lint && pnpm i18n:check && pnpm test && pnpm build` (+ `pnpm db:test` when the DB changed).

## Incidents (to be completed in Phase 9)

- Supabase project paused (free tier inactivity)
- Payment webhook failing
- AI provider down → switch `AI_PROVIDER`
