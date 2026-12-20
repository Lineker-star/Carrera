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

## Supabase staging (Phase 2)

- Project ref `xupdmbhfxkrtlerwzsqb`. Link once: `supabase login` then `supabase link --project-ref xupdmbhfxkrtlerwzsqb`.
- Apply migrations: `supabase db push`. Verify: `pnpm db:test`. Regenerate types: `pnpm db:types`.
- Push auth config: copy `supabase/.env.example` to `supabase/.env`, fill it, then `supabase config push`.
- Edge Function: `supabase secrets set SMS_PROVIDER=console SEND_SMS_HOOK_SECRET=<v1,whsec_…>` then `supabase functions deploy send-sms --no-verify-jwt --use-api`. Rotate the hook secret in both places together.
- Grant the first admin: set `ADMIN_EMAIL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`, then `pnpm seed:admin`.
- E2E test OTP: numbers `+237699000001`/`+237699000002`, code `123456` (staging only).
- SMS failing: check Edge Function logs (`send-sms`); signature errors mean the two hook secrets differ.
