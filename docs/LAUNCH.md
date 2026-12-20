# Launch checklist

Everything below needs an account, dashboard or decision that only the owner has. Code for each item is already shipped; these are the switches to flip. Nothing here is marked done unless it was verified.

## 1. Infrastructure

- [ ] Create a **production** Supabase project (paid tier, daily backups + PITR). Link CLI, `supabase db push`, `pnpm db:test` against a staging copy first.
- [ ] Run a **backup restore drill** into a scratch project and record the result in RUNBOOK.
- [ ] Vercel Pro project, production env vars (table below), custom domain, HTTPS + HSTS check.
- [ ] Email: Resend domain with SPF, DKIM, DMARC; set Supabase SMTP and `site_url`.
- [ ] Public status page and an on-call contact.
- [ ] Sentry (server + browser DSNs) and PostHog (key + `ANALYTICS_SALT`).

## 2. Auth

- [ ] `pnpm seed:admin` with your own `ADMIN_EMAIL` (kept blank in the repo on purpose).
- [ ] Remove every `[auth.sms.test_otp]` number from `supabase/config.toml` and push config.
- [ ] Real SMS provider, Turnstile keys, Google OAuth credentials.

## 3. Payments and AI

- [ ] Provider accounts, keys and webhooks (Stripe/CamPay/etc.); verify the CamPay adapter against live docs (D-070); then set `payments_live` flag.
- [ ] AI provider keys, confirm model ids, set budget and `CRON_SECRET` for the cron routes.
- [ ] `RESEND_API_KEY`, VAPID keys.

## 4. Legal

- [ ] Confirm the gig commission (10%) and 7-day auto-release window; finance sends gig refunds manually through the provider dashboard.
- [ ] Lawyer review of the five drafts in `messages/*.json` (`legal.*`); then bump `LEGAL_VERSION` in `src/lib/legal.ts` so users re-consent.
- [ ] Set `NEXT_PUBLIC_SUPPORT_EMAIL`.

## 5. Content and beta

- [ ] Add verified funding opportunities and investors in /admin/hub before promoting the Entrepreneur Hub.
- [ ] Target 20+ published courses and 100+ active jobs before public launch (admin console + org tools).
- [ ] 200-user beta: invite cohort by cohort, gating features with flags in `/admin/flags`; watch KPIs in `/admin`.
- [ ] Run Lighthouse on the deployed URL (local mobile preset: perf 80, a11y/best-practices/SEO 92-100; budget debt in D-085).

## Environment variables

See `.env.example` for the full list. Required in production: Supabase URL/anon/service keys, `NEXT_PUBLIC_SITE_URL`, `CREDENTIAL_SIGNING_KEY`, `CRON_SECRET`, `RESEND_API_KEY`, VAPID pair, `ANALYTICS_SALT`, Sentry DSNs, payment and AI keys, `NEXT_PUBLIC_SUPPORT_EMAIL`.
