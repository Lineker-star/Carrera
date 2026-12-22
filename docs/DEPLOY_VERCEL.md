# Deploying Carreraa to Vercel

Team: `megajtechnologies-3208s-projects`. Database: the Supabase project `xupdmbhfxkrtlerwzsqb` (all 44 migrations applied).

## Option A — automated (about 10 minutes)

1. Pick the production URL. Either a custom domain you own, or the free `https://carrera-<hash>.vercel.app` (you can add the domain later and re-run step 3).
2. Create a token at https://vercel.com/account/tokens (scope: the team above) and set it in PowerShell. Never paste it into chat or commit it:
   `$env:VERCEL_TOKEN = "..."`
3. From the repo root: `node scripts/deploy-vercel.mjs --site-url https://YOUR-DOMAIN` (add `--no-deploy` to only upload env vars). It links/creates the project `carrera`, uploads every value from `.env.production.local` (secrets as sensitive; `ALLOW_MOCK_PAYMENTS` is never set), then runs `vercel deploy --prod`.
4. Do the post-deploy steps below.

## Option B — manual in the dashboard

1. Vercel → Add New → Project → import `Lineker-star/Carreraa` (framework Next.js, package manager pnpm, defaults for build).
2. Settings → Environment Variables (Production): copy everything from `.env.production.local`, set `NEXT_PUBLIC_SITE_URL` to the public https URL. Tick "Sensitive" on all non-`NEXT_PUBLIC_` values. Do NOT set `ALLOW_MOCK_PAYMENTS`.
3. Deploy. Add the custom domain under Settings → Domains.

## Turnstile bot protection (required before anyone can sign in)

Supabase Auth has captcha enabled (`[auth.captcha]` in `supabase/config.toml`), so every sign-in request must carry a Cloudflare Turnstile token. Create a free Turnstile widget at https://dash.cloudflare.com (Turnstile → Add widget, add your site hostname), then:

- Vercel env: `NEXT_PUBLIC_TURNSTILE_SITE_KEY` = the site key, redeploy.
- Supabase dashboard → Authentication → Attack Protection → Enable CAPTCHA → Turnstile → paste the secret key.

## Staff sign-in with two factors

Link: `https://carreraa.site/en/staff/<ADMIN_ACCESS_TOKEN>` (`/fr/staff/...` for French). Step 1 password, step 2 a 6-digit code emailed to the staff address by the app itself (stored hashed in `staff_login_codes`, valid 10 minutes, 5 tries). It does not depend on Supabase email templates.
Vercel env: `ADMIN_ACCESS_TOKEN`, `ADMIN_2FA` (`on` default, `off` = password only), `RESEND_API_KEY`, `STAFF_EMAIL_FROM`.
Quick Resend setup without a domain: sign up at https://resend.com **with the staff email**, create an API key, set `RESEND_API_KEY` and `STAFF_EMAIL_FROM=Carreraa <onboarding@resend.dev>` (Resend only delivers `onboarding@resend.dev` mail to the account owner, which is exactly this use). For emails to other users, verify `carreraa.site` in Resend and set `EMAIL_FROM`.

## Secret staff sign-in link

Set the Vercel env var `ADMIN_ACCESS_TOKEN` (value in `.env.production.local`, 64 hex chars). The staff password sign-in page is `https://YOUR-ADDRESS/en/staff/<ADMIN_ACCESS_TOKEN>` (any other token gives a 404). Only accounts with a platform role can pass. Set or reset the admin password with `scripts/set-admin-password.mjs`. Change the password after the first login and never commit it.

## Post-deploy (required)

1. **Supabase auth URLs** (otherwise sign-in links fail): Dashboard → Authentication → URL Configuration → Site URL = your https URL; Redirect URLs add `https://YOUR-DOMAIN/**`. (Or edit `site_url` and `additional_redirect_urls` in `supabase/config.toml` and run `supabase config push`.)
2. **Cron jobs**: run from GitHub Actions (see D-096). In GitHub: Settings → Secrets and variables → Actions → add `SITE_URL` (your https address) and `CRON_SECRET` (same value as in Vercel). Run the "Scheduled jobs" workflow once by hand to test.
3. Open `/api/cron/partners` once (with the bearer secret) or wait for 03:00 UTC to fill the ACADEXXA catalogue (already filled in production).
4. Sign in with the admin email (magic link) and check `/admin`.
5. Add optional integrations as you obtain keys (each is an env var, then redeploy): Turnstile (`NEXT_PUBLIC_TURNSTILE_SITE_KEY` plus the secret in Supabase), Resend (`RESEND_API_KEY`, `EMAIL_FROM` and DNS records), an AI provider key, Notch Pay / CamPay keys and webhook URLs `https://YOUR-DOMAIN/api/webhooks/<provider>`, VAPID keys for push, Sentry/PostHog.
6. Remove the demo data before real users: `node --env-file=.env.production.local scripts/unseed-demo.mjs --yes`.
7. Re-run the checklist in `docs/LAUNCH.md` (Supabase test phone numbers, WAF rate limits, backups on Pro, legal review).

## Smoke test after the first deploy

`/` and `/fr` load, `/en/courses` lists courses, sign-in email arrives, `/api/cron/partners` returns 401 without the secret, `/.well-known/assetlinks.json` and `/manifest.webmanifest` respond.
