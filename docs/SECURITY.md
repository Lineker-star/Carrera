# Security

Baseline policies. Aim: OWASP ASVS L2. Last reviewed: Phase 9.

## Rules

- RLS is the source of truth for authorization; server code adds checks, never replaces them. Every table has RLS and explicit policies in the migration that creates it. pgTAP tests cover the denials.
- Service-role key only in `src/server/admin/**`, cron/webhook routes, Edge Functions. Never in browser code.
- Secrets only in Vercel/Supabase/GitHub environments; `.env*` is git-ignored (except `.env.example`). Env is validated by `src/lib/env.ts`. CI runs gitleaks over the full history and `pnpm audit --prod` (weekly and on every PR); Dependabot opens weekly update PRs.
- Server-only modules import `server-only`.
- Jobs may never charge applicants; listings are scored for scam signals and reportable.

## Browser hardening

- **CSP** is built per request in `src/proxy.ts` (`src/lib/security-headers.ts`): `script-src 'self' 'nonce-…' 'strict-dynamic'` (no `unsafe-inline`, no `unsafe-eval` in production), `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`, `form-action 'self'`, `upgrade-insecure-requests`. `connect-src` allows only the app, the Supabase project (https and wss) and Sentry ingest. `frame-src` allows only Cloudflare Turnstile. Inline style attributes are allowed (`style-src-attr`), inline style elements need the nonce.
- Static headers on every route (`next.config.ts`): HSTS (2 years, preload), `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (camera, microphone, geolocation, payment, usb off), `Cross-Origin-Opener-Policy: same-origin`. `X-Powered-By` is removed.
- The service worker (`public/sw.js`) never caches `/api` or `/auth`, only caches a short allow-list of pages, and drops them on sign-out.

## Authentication and abuse limits

- Phone OTP (Supabase Auth) with Cloudflare Turnstile on sign-in; limits are set in `supabase/config.toml` (`[auth.rate_limit]`; SMS 30/hour per IP in staging). Suspended accounts are banned in Auth and treated as signed out by every server action and page.
- Database-enforced limits (security-definer RPCs, so clients cannot bypass them): messages 60/min per user, reports 10/day, data export 3/day, applications and alerts per user, AI calls per day (plan based) and a monthly AI budget, payments per hour.
- Messaging is relationship-gated (application or talent invite), supports block and report, and clients cannot insert messages directly.
- Webhooks verify signatures and re-verify with the provider; the ledger is double-entry and checked by `unbalanced_orders`.

## Privacy

- Data minimisation: public pages expose only fields the user made public. Analytics are server-side only (PostHog via `/api/cron/analytics`), pseudonymised with an HMAC of the user id, carry ids and categories but never names, contact details or message text, and respect a per-user opt-out (Settings, Data and privacy). No analytics cookies, so no cookie banner is required.
- Sentry events are scrubbed of cookies, headers, request bodies and user data before they leave the app.
- Users can download all their data (`/api/account/export`) and delete their account (30-day grace, then purge).
- Staff actions that change users, roles, flags, content, payments or verification are written to the insert-only `audit_logs` table and are visible to admins at `/admin/audit`.

## Reporting a vulnerability

Email the owner (Mega J Technologies) privately; do not open a public issue. Acknowledge within 72 hours.

## Breach procedure

1. Contain: rotate keys (Supabase service role, JWT secret if needed, payment and email keys), disable the affected function or route, suspend affected accounts.
2. Assess scope with `audit_logs`, Supabase and Vercel logs, and Sentry.
3. Notify affected users and the authority as required by Cameroon's personal-data law and GDPR/NDPR principles, within 72 hours of confirmation where a duty applies.
4. Post-mortem written in `docs/` within a week; track fixes as migrations or commits.

## Owner checklist before launch

- Remove every `[auth.sms.test_otp]` number from `supabase/config.toml` and run `supabase config push`.
- Set real Turnstile keys, SMS provider, SMTP and `site_url`; confirm HSTS only after HTTPS works on the final domain.
- Set `CRON_SECRET`, `ANALYTICS_SALT`, payment webhook secrets, `RESEND_API_KEY`, VAPID keys; never reuse staging secrets.
