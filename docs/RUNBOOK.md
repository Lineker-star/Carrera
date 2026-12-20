# Runbook

Operational procedures for the on-call owner.

## Local development (Windows PowerShell)

1. `corepack enable` · `pnpm install`
2. Copy `.env.example` → `.env.local` and fill values.
3. `pnpm dev` → http://localhost:3000 (redirects to `/fr`).
4. Database: `pnpm db:start` (needs Docker). Without Docker, link the **staging** Supabase project (`supabase link`) and use `supabase db push`. Never push untested migrations to production.

## Verification

`pnpm typecheck && pnpm lint && pnpm i18n:check && pnpm test && pnpm build` (+ `pnpm db:test` when the DB changed, `pnpm test:e2e` for flows).
Playwright shares one database between its mobile and desktop projects; sign-ins consume the Supabase SMS rate limit (30/hour per IP), so run large suites in pieces. Payments e2e switches `payments_live` on; reset it afterwards (`/admin/payments` or `select public.set_payments_live(false)`).

## Scheduled workers (Vercel Cron, `vercel.json`)

All are `GET` with `Authorization: Bearer $CRON_SECRET`.

| Route                     | Every  | Does                                                              |
| ------------------------- | ------ | ----------------------------------------------------------------- |
| `/api/cron/notifications` | 5 min  | Email and web push delivery for new notifications                 |
| `/api/cron/analytics`     | 5 min  | Forwards anonymised product events to PostHog (no-op without key) |
| `/api/cron/payments`      | 15 min | Reconciles pending orders with the payment provider               |
| `/api/cron/embeddings`    | 15 min | Refreshes job and profile embeddings                              |

A worker returning 401 means `CRON_SECRET` differs between Vercel and the cron configuration. Workers are idempotent; re-run them by hand with curl after an outage.

## Incidents

- **Supabase project paused** (free tier inactivity): restore it in the dashboard, then check `/api/cron/*` responses and re-run `supabase db push --dry-run` to confirm migrations are in sync.
- **Sign-in codes not arriving**: check the `send-sms` Edge Function logs; signature errors mean the two hook secrets differ. Confirm the SMS gateway balance. Fallback: email link sign-in.
- **Payment webhook failing**: provider dashboard shows the delivery errors; the 15-minute reconcile worker settles paid orders anyway. For a stuck order use `/admin/payments` (reconcile). If the ledger is unbalanced (`/admin/payments` shows it) stop payouts and investigate before resuming.
- **AI provider down**: set `AI_PROVIDER` to the other provider (or `mock` to disable generation); quotas and budget (`AI_MONTHLY_BUDGET_USD`) are enforced in SQL.
- **Notification emails or push not sent**: `notifications.email_state` / `push_state` hold `failed`/`skipped`; skipped means no provider key. Fix the key and the worker retries failed rows (max attempts apply).
- **Abusive user**: `/admin/users` → suspend with a reason (audited). Reports queue: `/admin/reports`.
- **Bad deploy**: promote the previous Vercel deployment; migrations are forward-only, so ship a corrective migration rather than editing an applied one.
- **Realtime not updating**: the browser must call `authorizeRealtime()` before subscribing (D-078); check the table is in the `supabase_realtime` publication (`orders`, `notifications`, `messages`, `conversation_members`). Pages also refresh on a 20-second safety interval.

## Backups and restore

- Supabase takes daily backups (Pro plan: point-in-time recovery). Before any risky migration run `supabase db dump --linked -f backup.sql` (schema) and `--data-only` for data, and store the files outside the repository.
- Restore test (do this on a scratch project before launch and after major schema changes): create a new Supabase project, `supabase link` to it, `psql` the schema dump then the data dump (or restore a dashboard backup), run `supabase db push` to confirm no migration is pending, run `pnpm db:test`, and sign in with a test number. Record the date and result below.

| Date      | Source  | Target          | Result                                              |
| --------- | ------- | --------------- | --------------------------------------------------- |
| _pending_ | staging | scratch project | owner to run before launch (needs dashboard access) |

## Supabase staging (Phase 2)

- Project ref `xupdmbhfxkrtlerwzsqb`. Link once: `supabase login` then `supabase link --project-ref xupdmbhfxkrtlerwzsqb`.
- Apply migrations: `supabase db push`. Verify: `pnpm db:test`. Regenerate types: `pnpm db:types`.
- Push auth config: copy `supabase/.env.example` to `supabase/.env`, fill it, then `supabase config push`.
- Edge Function: `supabase secrets set SMS_PROVIDER=console SEND_SMS_HOOK_SECRET=<v1,whsec_…>` then `supabase functions deploy send-sms --no-verify-jwt --use-api`. Rotate the hook secret in both places together.
- Grant the first admin: set `ADMIN_EMAIL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`, then `pnpm seed:admin`. More staff can be granted in `/admin/users`.
- E2E test OTP numbers and code `123456` live in `supabase/config.toml` (`[auth.sms.test_otp]`); remove them before launch.

## PWA and service worker

`public/sw.js` is served with `no-cache`. To invalidate every client cache bump `VERSION` at the top of the file and deploy. Push subscriptions live in `push_subscriptions`; rows are deleted automatically when a push service reports the endpoint gone.
