# Launch checklist

Everything below needs an account, dashboard or decision that only the owner has. Code for each item is already shipped; these are the switches to flip. Nothing here is marked done unless it was verified.

## 1. Infrastructure

- [~] Production Supabase project: the existing `Carreraa` project (`xupdmbhfxkrtlerwzsqb`, eu-west-2) is the production target; all 42 migrations are applied. Still to do: upgrade the organization to Pro for backups + PITR, delete leftover e2e users/rows (numbers 699000xxx, 'E2E' content), and generated secrets are in the gitignored `.env.production.local` (copy to Vercel).
- [ ] Run a **backup restore drill** into a scratch project and record the result in RUNBOOK.
- [ ] Vercel Pro project, production env vars (table below), custom domain, HTTPS + HSTS check.
- [ ] Email: Resend domain with SPF, DKIM, DMARC; set Supabase SMTP and `site_url`.
- [ ] Public status page and an on-call contact.
- [ ] Sentry (server + browser DSNs) and PostHog (key + `ANALYTICS_SALT`).

## 2. Auth

- [x] Admin seeded in the production project (2026-12-21) via `node --env-file=.env.production.local scripts/seed-admin.mjs`. The address lives only in the gitignored env file.
- [x] Test OTP numbers removed from `supabase/config.toml` and pushed (2026-12-21). Consequence: e2e sign-in no longer works against this project; run e2e against a separate staging project.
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

## 6. Messaging channels and locales (Phase 14, owner actions)

- [ ] WhatsApp: create a Meta Business account and WhatsApp Cloud API number, set `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`; point the webhook to `/api/bot/whatsapp`; get a notification template approved and set `WHATSAPP_TEMPLATE_NAME` (body takes 3 variables: title, text, link).
- [ ] SMS: choose the provider (pilot: Android gateway) and set `SMS_PROVIDER`, `SMS_GATEWAY_URL/USER/TOKEN`. Check operator rules on sender ID and opt-in wording.
- [ ] USSD: get a shortcode from an aggregator (e.g. Africa's Talking) and set its callback to `/api/bot/ussd?secret=<USSD_SECRET>`.
- [ ] Have native speakers review `messages/pt.json` and `messages/ar.json` (including RTL layout) before advertising those languages.
- [ ] None of the three channels has been exercised against a live provider; run an end-to-end test with real accounts before enabling.

## 7. Mobile apps (owner actions, see docs/MOBILE_APPS.md)

- [ ] Google Play developer account, build the TWA with Bubblewrap, set `ANDROID_SHA256_FINGERPRINTS` and `NEXT_PUBLIC_PLAY_STORE_URL` (or host the APK and set `NEXT_PUBLIC_ANDROID_APK_URL`).
- [ ] Apple Developer account and a Mac: build the Capacitor shell, add native push, submit, then set `NEXT_PUBLIC_APP_STORE_URL`.
- [ ] Until then the landing buttons install the PWA from the browser. Test it on a real Android phone (Chrome) and iPhone (Safari).
- [ ] Review the signed-in screens at 360, 768 and 1280px after the layout widening.

## 8. Security follow-ups found while testing (2026-12-21)

- [ ] **Confirm the test-OTP backdoor is gone.** After removing `[auth.sms.test_otp]` from `config.toml`, a signed-in e2e run still accepted code `123456` for an e2e number. It may have used a code stored before the change, but I could not prove that. In the Supabase dashboard open Authentication > Providers > Phone > "Test Phone Numbers and OTPs" and delete every entry (the CLI cannot clear the list). The repo keeps one all-zero placeholder only so the CLI has something to push.
- [x] E2E specs that create data now refuse to run unless `E2E_ALLOW_REMOTE_DB=1` is set, so they cannot touch production by accident. Use a separate staging project for e2e.

## 9. Audit follow-ups (owner actions)

- Confirm `ALLOW_MOCK_PAYMENTS` is **unset** in Vercel production (otherwise the mock provider can mark orders paid).
- Add Vercel WAF / rate limits on `/api/*` and the auth server actions; keep the Supabase redirect allowlist strict.
- Before enabling a live payment provider, verify the amount/currency fields in its sandbox and add the comparison in `src/server/payments/service.ts`.

- pgTAP `academy`, `jobs` and `organizations` count whole tables and assume an empty database: run `pnpm db:test` on an empty staging project, or after `unseed-demo.mjs --yes`. Remove the demo data before real launch.

## 10. Sister platforms (owner actions)

- Run `/api/cron/partners` once after deploy (or wait for the daily Vercel cron) to fill the ACADEXXA catalogue.
- Ask the ACADEXXA team for a JSON API or partner OAuth so Carreraa can verify certificates and offer single sign-on; until then certificates stay "declared".
- Ask the One Village team for a jobs/services feed or API (and a public site). Today it only serves a title page, so Carreraa links out.
- Optional env: `NEXT_PUBLIC_ACADEXXA_URL`, `NEXT_PUBLIC_ONEVILLAGE_URL` (must stay on the partners' hosts).

## 11. Captcha is temporarily OFF (re-enable before real users)

On 2026-12-22 `[auth.captcha] enabled = false` was pushed to production so the staff link could sign in before Turnstile existed. While off, SMS/email sign-in has no bot protection. Set up Turnstile (see DEPLOY_VERCEL.md), then set `enabled = true`, paste the secret in the Supabase dashboard (or `TURNSTILE_SECRET`) and run `supabase config push`.

## 12. Email code sign-in and Google sign-in (owner actions)

Everyone now signs in with an emailed 6-digit code (this also creates the account).

1. **Verify your sending domain in Resend** (Domains, add `carreraa.site`, add the DNS records it shows). Until this is done Resend only delivers to your own address, so the app automatically falls back to Supabase's sign-in link email (rate limited on the free plan). In Vercel set `EMAIL_FROM` to `Carreraa <noreply@carreraa.site>` once the domain shows Verified.
2. **Google sign-in**: in Google Cloud Console create an OAuth client (Web). Authorised redirect URI: `https://xupdmbhfxkrtlerwzsqb.supabase.co/auth/v1/callback`. In Supabase dashboard go to Authentication, Providers, Google, switch it on and paste the client id and secret. In Vercel set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` and redeploy. The Continue with Google button then appears at the top of the sign-in page.
3. Optional: set Supabase Site URL and redirect URLs already include carreraa.site (config.toml).

## Environment variables

See `.env.example` for the full list. Required in production: Supabase URL/anon/service keys, `NEXT_PUBLIC_SITE_URL`, `CREDENTIAL_SIGNING_KEY`, `CRON_SECRET`, `RESEND_API_KEY`, VAPID pair, `ANALYTICS_SALT`, Sentry DSNs, payment and AI keys, `NEXT_PUBLIC_SUPPORT_EMAIL`.
