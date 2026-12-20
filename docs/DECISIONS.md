# Decisions & deviations

Record every deviation from `docs/MASTER_SPEC.md` and every non-obvious choice here. Newest first.

## 2026-12-20 — Phase 0

### D-001 Spec file formatted by Prettier

`docs/MASTER_SPEC.md` was moved from the repo root to `docs/` as the spec requires. An initial `prettier --write .` re-flowed its Markdown tables/spacing (content unchanged, 802 → 920 lines). The file is now in `.prettierignore` so it is never touched again.

### D-002 Next.js 16.5 template defaults changed

`create-next-app` generated `cacheComponents: true` and `partialPrefetching: true` in `next.config.ts`. These are not in the spec and change how dynamic data (cookies, Supabase sessions, next-intl) must be wrapped in Suspense. They were **removed** for Phase 0; revisit in Phase 1/2 once auth and the shell exist and we can evaluate them against the performance budget.

### D-003 Scaffolding done in a temp folder

The repo folder is `Carrera` (capital C) and `create-next-app` rejects capitalised npm names. The app was generated as `carrera` in a scratch directory and copied in; `package.json` name is `carrera`.

### D-004 shadcn/ui base

Superseded by D-010 (Radix base re-initialised).

### D-005 pnpm build scripts blocked

pnpm 11 blocks dependency build scripts by default. `pnpm-workspace.yaml` `allowBuilds` explicitly sets `sharp`, `unrs-resolver`, `@parcel/watcher`, `@swc/core` to `false` (none are needed: Next.js uses prebuilt sharp binaries, and next-intl's SWC extractor is not used).

### D-006 `AGENTS.md` / `CLAUDE.md` include the Next.js agent block

`next dev` re-adds a "This is NOT the Next.js you know" block to `AGENTS.md`. To keep `CLAUDE.md` and `AGENTS.md` identical (spec requirement) and the tree stable, both contain Section 2 rules followed by that generated block. Docs for the installed Next version live in `node_modules/next/dist/docs/`.

### D-007 Bootstrap home route

Spec says "no feature pages yet" but `pnpm dev`/`build` need a route. `src/app/[locale]/page.tsx` renders only the brand name and slogan from i18n; Phase 1 replaces it with the real home page.

### D-008 Docker/GitHub CLI unavailable on the dev machine

Neither Docker nor `gh` is installed. Per Section 2, DB work will link the remote **staging** project (Phase 2) rather than skipping migrations. Phase 0 creates no migrations. GitHub repo creation and the CI run must be done by the owner (see PROGRESS.md).

### D-009 Playwright browsers not installed in Phase 0

`@playwright/test` and config are in place with a locale smoke test; browser binaries are installed on demand (`pnpm exec playwright install`) and in CI from Phase 1 when e2e becomes a gate.

### D-010 shadcn re-initialised with Radix; `cn` helper rewritten

D-004 resolved: re-ran `shadcn init -b radix` (style `radix-nova`, `radix-ui` package) to match the spec. The CLI generated `import { cn } from "cn"` (a third-party npm package named `cn`); that dependency was removed and `src/lib/utils.ts` uses the standard `clsx` + `tailwind-merge` implementation. If a later `shadcn add` reintroduces `from "cn"`, replace it with `@/lib/utils`.

### D-011 jsdom pinned to 26

`jsdom@31` pulls `undici@8`, which crashes on the dev machine's Node 22.14 (`Cannot read properties of undefined (reading 'bind')`), so Vitest could not start workers. Pinned `jsdom@26`; revisit when Node LTS is upgraded.

## 2026-12-20 — Phase 1

### D-012 Semantic `accent` keeps shadcn meaning; teal is `brand`

Spec §8.2 maps `--accent` to teal-600. shadcn components use `accent` for hover/selected surfaces, where a solid teal would be heavy and fail contrast with white. `--accent` is therefore a subtle navy tint; teal is exposed as `bg-brand` / `text-brand-foreground` (fills carry navy text) and `text-brand-text` (teal-700 light / teal-300 dark) for text. `--highlight` is gold as specified. Gold/teal-500 are never used as text on white.

### D-013 CTAs are in-page anchors until auth exists

No sign-up/sign-in routes exist before Phase 2, and rule 1 forbids dead buttons. Home CTAs therefore scroll to `#how` / `#employers`. Phase 2 repoints the primary CTAs to sign-up.

### D-014 Shell layouts exist without pages

`(app)` and `(admin)` route-group layouts (sidebar, bottom nav, admin nav) are built now as the spec asks, but have no pages or guards; nav targets (`/dashboard`, `/learn`, …) are created in later phases. The org context switcher is omitted until Phase 3. Guards arrive with auth in Phase 2.

### D-015 Dev-only design page is English-only

`/[locale]/design` returns 404 in production (`NODE_ENV`), so its copy is not i18n'd. Portalled components (dialog, sheet, menu, toast) follow the global theme toggle; inline components are shown side by side in light and dark.

### D-016 Client i18n messages trimmed

The root layout passes only `nav`, `shell`, `brand` to `NextIntlClientProvider`; page copy stays server-side.

### D-017 Performance gap (to close in Phase 9)

Lighthouse mobile on production build: performance 92, accessibility 100, best-practices 100, SEO 100 on both `/fr` and `/en` (meets DoD ≥ 90). Against the Section 2 budget: first-load JS ≈ 171.5 KB transferred (budget 170 KB, framework chunks ≈ 118 KB) and simulated LCP ≈ 3.3 s (budget 2.5 s). `font-display: optional` did not change LCP, so it was reverted to `swap` (§8.3). Revisit in the Phase 9 performance pass.

### D-018 Testimonials section omitted

Spec: "testimonials placeholder section hidden until real content". Rather than ship hidden markup, no section exists; a comment marks the slot in the home page.

### D-019 Lite mode not yet built

Reduced-motion is honoured globally. The Lite-mode toggle belongs with the Academy/PWA phases and is not stubbed here.

## 2026-12-20 — Phase 2

### D-020 One Supabase project = "staging"

Only the `Carrera` project (`xupdmbhfxkrtlerwzsqb`, eu-west-2, Postgres 17) exists. It is treated as **staging**; a separate production project is created in Phase 10. The CLI is linked to it. Docker is unavailable, so migrations are applied with `supabase db push` (no local stack), as Section 2 prescribes.

### D-021 RLS helper functions split across migrations

Spec puts `is_platform`, `is_admin`, `has_org_role` in migration 0002. They reference tables that do not exist yet, so: `is_platform`/`is_admin` live in `0003_identity` (right after `platform_roles`); `has_org_role` is created with `organization_members` in Phase 3. 0002 contains only the enums. Migration files: `…0001_extensions`, `…0002_enums`, `…0003_identity`, `…0004_profile_phone_e164`.

### D-022 Column-level grants on `profiles`

`authenticated` may only UPDATE descriptive columns (`handle, full_name, avatar_path, headline, bio, country_code, region, city, locale, date_of_birth, gender, open_to_work, visibility`). `phone` (mirrored from auth), `deleted_at`, `completeness`, `onboarding_step`, `embedding` are not user-writable; deletion goes through `request_account_deletion()` / `restore_account()` (SECURITY DEFINER). There is no INSERT/DELETE policy: rows come from the `handle_new_user` trigger and cascade from `auth.users`. A nightly pg_cron job (`purge_deleted_accounts`) hard-deletes accounts soft-deleted > 30 days ago.

### D-023 pgTAP runs against staging, rolled back

`supabase test db` needs Docker. `pnpm db:test` uses it when Docker exists; otherwise `scripts/db-test.mjs` executes each `supabase/tests/*.test.sql` against the linked project inside a transaction that ends in `ROLLBACK` (pgTAP is installed inside that transaction too, so nothing persists). Failure detection was verified (wrong plan and a deliberately wrong assertion both fail the run). `db:types` uses `--linked` for the same reason.

### D-024 Auth configuration lives in `supabase/config.toml` and is pushed with `supabase config push`

Applied to staging: phone signup on, email confirmations on, Turnstile CAPTCHA on, Send-SMS hook → Edge Function `send-sms`, `site_url=http://localhost:3000`, redirect allow-list `localhost:3000/**`. Side effect found in the diff: the pushed config also touches storage settings (vector buckets), which I turned back off. **TODO before production:** remove `[auth.sms.test_otp]`, set real Turnstile keys, real `site_url`/redirect URLs (Vercel domains), and a real SMS provider.

### D-025 Turnstile uses Cloudflare's public test keys on staging

Site key `1x00000000000000000000AA`, secret `1x0000000000000000000000000000000AA` (always pass). This makes e2e possible while exercising the real widget + Supabase server-side verification. Real keys replace them before launch (they live in `.env.local` / `supabase/.env`, never committed).

### D-026 SMS delivery

Hook secret generated locally and set as Edge Function secret `SEND_SMS_HOOK_SECRET`; `SMS_PROVIDER=console` on staging (logs the SMS in function logs). The `android_gateway` adapter targets the "SMS Gateway for Android" `POST /messages` Basic-auth API (`SMS_GATEWAY_URL/USER/TOKEN`); if the pilot uses a different gateway, only `adapters.ts` changes. `twilio`, `africastalking`, `orange_sms` adapters are intentionally not written until contracted. The function was deployed with `--use-api` (no Docker).

### D-027 Google sign-in is flag-gated

No Google OAuth client exists yet. The flow (server action → `signInWithOAuth` → `/auth/callback`) is implemented, but the button only renders when `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`, to avoid shipping a button that fails. Needs a Google client id/secret in Supabase Auth, then flip the flag.

### D-028 Pending OTP phone lives in an httpOnly cookie

`/verify` has no phone in the URL; the number is kept in a 10-minute httpOnly cookie set by the server action (keeps PII out of URLs/logs). Direct visits to `/verify` without it redirect to sign-in.

### D-029 Post-login destination and route classification

No dashboard exists yet, so the default post-login route is `/settings`. `/verify` (OTP page) is an _exact_ auth route; `/verify/[code]` (public credential page, Phase 4) stays public. Redirect targets are validated by `safeNext` (same-origin relative paths only).

### D-030 Deferred from §10

Optional password sign-in, TOTP MFA for admin/finance, per-IP/phone rate limits (Supabase's built-in limits apply for now; Postgres token bucket is Phase 9), consent capture at sign-up (needs legal pages, Phase 10; the `consents` table and RLS exist), data export (Phase 9), `src/server/admin` service-role client (no app code needs it yet; `scripts/seed-admin.mjs` covers the seed).

### D-031 Secret key format

`sb_secret_…` was rejected by `auth.admin` calls in `@supabase/supabase-js@2.120`, so `.env.local` holds the legacy `service_role` JWT instead. Revisit when the SDK/Auth supports the new key for admin endpoints.

### D-032 Email magic link not exercised end to end

Phone OTP is covered by Playwright with a test number. The email path uses the same action/validation/Turnstile code and `/auth/callback` PKCE exchange, but no inbox is reachable from CI/this machine (hosted Supabase has no Mailpit), and the built-in SMTP is rate-limited to a few mails/hour. It needs a one-time manual smoke test; real email delivery needs custom SMTP (Resend) before launch.
