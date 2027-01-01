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

### D-033 Org helper functions live in migration 0005

`has_org_role`, `is_org_member` and `is_staff` are defined in `20261220000005_organizations.sql` (not 0003) because they need `organization_members`. All are `security definer`, `search_path = ''`, so policies on those tables don't recurse (follow-up to D-021).

### D-034 Skills taxonomy is reference data in a migration

499 skills in 32 categories (EN/FR, trades, agriculture, health, IT, finance, admin, education, hospitality, construction) are seeded by `20261220000007_skills_seed.sql`, generated from `scripts/data/skills.mjs` by `scripts/generate-skills-migration.mjs` (idempotent upsert on slug). **No ESCO URIs were added**: the spec says "where available" and I will not invent URIs; the `esco_uri` column stays null until mapped from the official ESCO dataset. Search is accent-insensitive (`immutable_unaccent` + generated `tsvector` + trigram) through `search_skills()`.

### D-035 Organizations are created and reviewed only through RPCs

`create_organization` (max 5 owned orgs, unique slug suffixing) is the only way to insert an org; direct INSERT is not granted. Authenticated users may UPDATE only descriptive columns (name, logo/cover path, description, contact, location, size, industry, registration_number). `verification` is never user-editable: `submit_verification_request` (owner/admin, needs registration number and 1-5 documents under `{orgId}/`) and `review_verification_request` (platform admin/moderator; rejection needs notes) change it and write to `audit_logs`, which is insert-only (no UPDATE/DELETE grants) and readable by admins only.

### D-036 Invites are shareable links, not delivered messages

Invites carry a 48-hex token and expire after 7 days. Email/SMS delivery needs Resend/SMS templates (Phase 9), so the UI shows a copyable link. Acceptance is bound to identity: the accepting user's auth email or phone (normalised with `to_e164`) must equal the invite's contact, so a leaked link is useless to anyone else. Invites cannot grant `owner`.

### D-037 Owner protection and orphaned orgs

`guard_member_change` blocks removing/demoting the last owner and lets only owners change owners. It deliberately does not fire on cascade deletes, so hard-deleting an auth user (account purge after 30 days) can leave an org without an owner. Acceptable for now; revisit with ownership-transfer in Phase 9.

### D-038 Onboarding gate and completeness

`profiles.onboarding_step` (0-6; 6 = done) is the single source of truth. `requireOnboardedUser` in the `(app)` and `(org)` layouts redirects to `/onboarding` until it reaches 6; every step except language is skippable. Users can re-enter a step with `/onboarding?edit=1&step=N` from the completeness list. `profile_completeness()` runs in a before-insert/update trigger so the score cannot drift (weights: name 15, headline 10, location 10, bio 10, 5+ skills 25, goals 10, CV 10, contact 10). The CV is only stored (private `documents` bucket, magic-byte check); parsing is Phase 7.

### D-039 Scope trims for Phase 3

No org logo/cover upload UI yet (columns and storage paths exist; arrives with the public org page). The admin console exposes only the implemented page (`/admin/orgs`); the other nav entries return in the phases that build them (no routes without features). The admin layout returns the 404 UI for non-staff but the HTTP status can be 200 once streaming starts; data is protected by RLS regardless.

### D-040 e2e test data

Playwright uses service-role access (from `.env.local`, tests only) to reset users and grant the admin role to test number `…013`/`…023`. Test OTP numbers `237699000011-14` (mobile) and `…021-24` (desktop) were added to `[auth.sms.test_otp]`; remove all test numbers before launch (see RUNBOOK).

### D-041 Credential signing runs in the Next.js server, not an Edge Function

The spec names a `credential-sign` Edge Function. Credentials are issued from authenticated server actions (org attestation now, course completion in Phase 5), so signing happens in `src/server/credentials/issue.ts` with `node:crypto` Ed25519 and the key from `CREDENTIAL_SIGNING_KEY` (server env only). This avoids a pg_net hop and a second implementation of the canonical-JSON rules. Inserts into `credentials` have no RLS policy for end users: only the service role (after an explicit permission check) can mint. The public key is published at `/.well-known/carrera-keys` as a JWK (`kid` = `CREDENTIAL_KEY_ID`) so third parties can verify offline. Rotating keys = new `kid`; old credentials keep their `key_id` (multi-key verification is a follow-up; today only the current key verifies).

### D-042 Verification is signature + database state

`/verify/[code]` loads the row through the anon-callable `verify_credential` RPC (limited fields) and re-verifies the Ed25519 signature over the canonicalised stored payload. States: valid, revoked, expired, tampered, not found. Tampering with the stored payload fails verification even if the status column says active. Revocation (`revoke_credential`) is limited to platform admins and the issuing org's owner/admin and writes the audit log.

### D-043 Public profiles are opt-in and served by one RPC

`profiles` still has no public SELECT policy. `/u/[handle]` calls `get_public_profile`, which returns nothing unless `visibility.profile = 'public'`, and includes each section only if its visibility is not `private`. Contact data, DOB and gender are never returned. Avatars and portfolio media live in two public-read buckets (`avatars` 200 KB, `portfolio-media` 3 MB, magic-byte checked); a portfolio item's `private` flag hides it from the profile, but the object URL itself is unguessable, not access-controlled. Do not store sensitive documents there (use `documents`).

### D-044 Endorsement anti-abuse

`endorse_skill` is the only insert path: endorser must be onboarded, not the subject, the subject must hold the skill and have a public profile, max 10 endorsements/day overall and 3/day per person, one per (endorser, person, skill). Three endorsements upgrade the skill source `self -> endorsement` (and drop back below 3). Skills verified by an org or a course are locked from self-editing/deleting.

### D-045 Brand icons

lucide-react no longer ships Facebook/LinkedIn glyphs, so share buttons use text + a generic share icon.

### D-046 Lighthouse for the public profile

Mobile run against the production build on this (noisy) Windows machine: a11y 100, best practices 100, SEO 100, performance 89-90 (the home page measures 88 in the same session; the earlier 92 was a quieter run). LCP is the h1 text (no hero image); the JS budget gap from D-017 still applies.

### D-047 Quiz answers live in a separate table

`quiz_questions` holds prompts/options only; the keys are in `quiz_answer_keys` (staff-only RLS). Learners reach answers only through `submit_quiz_attempt` (security definer), which grades server-side and returns per-question correctness + explanations. An e2e test asserts the player payload has no key material.

### D-048 Lesson media access

Uploaded lesson media sits in a private bucket. The server reads the lesson through the caller's RLS session first (enrolled / staff / published preview); only then does it mint a 1 h signed URL with the admin client (`signedMediaUrl`). External videos are https links (YouTube/Vimeo embed via nocookie, or direct files).

### D-049 Course certificates

Completion is detected in SQL (`mark_lesson_done` returns `completed_now`); the server action then calls `finalizeCourseCompletion`, which upserts course skills into the passport (source `course`) and issues the signed credential idempotently (`sourceRef = courseId`).

### D-050 INSERT … RETURNING and RLS

A security-definer visibility helper cannot see a row inserted by the same statement, so `INSERT … RETURNING` failed for new courses and lessons. Added direct select policies (`courses_select_own`, `lessons_read_staff`) and pgTAP regressions.

### D-051 Deviations

(1) Cloudflare R2 presigned multipart upload for media >50 MB is not implemented: no R2 credentials exist yet. Instructors upload up to 50 MB to Supabase Storage or link larger media by https. (2) Paid courses can be drafted but `review_course` refuses to publish them until the `payments_live` flag is true (Phase 8). (3) Lite mode is a cookie (`carrera-lite`) read by the player (audio-only when an audio version exists, click-to-load video); full offline caching arrives with the Phase 9 service worker.

### D-052 e2e on production builds

`waitForLoadState("networkidle")` never settles against `next start` (prefetch traffic), so Playwright specs avoid it for new pages and CI-style runs use the default dev web server.

### D-053 Application ratings live in `application_reviews`

The spec put `rating` on `applications`. Candidates can read their own application row, so a rating there would leak. Ratings (and private notes, `application_events.kind = 'note'`) are staff-only: `application_reviews` has no applicant policy and `application_events` hides notes from applicants. pgTAP proves candidates see neither.

### D-054 "Rich text" is a Markdown subset

Job descriptions use plain text with paragraphs, `- ` bullets and `**bold**`, rendered by `src/lib/markdown-lite.tsx` (no `dangerouslySetInnerHTML`, no HTML parsing). A WYSIWYG editor would add JS weight and an XSS surface for no pilot benefit.

### D-055 Notifications table now, email delivery in Phase 9

`notifications` (in-app, Realtime-ready) and the `domain_events` outbox exist from Phase 6 so every ATS action notifies the candidate. Email/ICS delivery and alert digests consume `domain_events` in Phase 9 (React Email templates). Until then interview invites are an in-app notification plus a downloadable `.ics` (`/api/ics/[id]`).

### D-056 Job risk scoring and moderation

`job_risk_before` scores asks-payment (+50), personal e-mail (+15), WhatsApp-only (+20), unrealistic salary (+25), thin description (+10) and unverified org (+10). `submit_job` publishes immediately only for a verified org with risk < 40; everything else goes to `/admin/jobs`. Unverified orgs may have 3 open jobs. Editing a live job of an unverified org (or risk >= 40) sends it back to review. Three open reports auto-move a job to review.

### D-057 Talent search is consented and verified-only

`search_talent` requires a verified organization and candidates with `open_to_work = true`, returns only passport-level data, and invites are rate-limited. Vector similarity in `job_match` arrives with embeddings in Phase 7; Phase 6 matching is skill overlap (0.7), location (0.2), recency (0.1).

### D-058 Recruiter CV access and `/jobs` visibility

CVs are in a private bucket; the server authorizes through an RPC (`application_document_path`) and only then mints a short-lived signed URL with the admin client. `/jobs` search stays behind sign-in as in the spec, while `/j/[id]` is public with `JobPosting` JSON-LD.

### D-059 Column-level grants and `select *`

`jobs.risk_score`, `risk_flags` and `embedding` are not granted to clients, so `select("*")` on `jobs` fails with permission denied. Queries list columns explicitly. Client-module constants must not be imported into Server Components (they become references), so form defaults live in `job-defaults.ts`.

### D-060 AI SDK 7 and provider defaults

The installed AI SDK is v7 (`ai@7`, `@ai-sdk/react@4`): streaming uses `toUIMessageStream` + `createUIMessageStreamResponse`, stop conditions use `isStepCount`, tests use `MockLanguageModelV4` from `ai/test`. Providers (`google`, `groq`, `openrouter`, `openai`) are selected by `AI_PROVIDER`; groq and openrouter go through the OpenAI-compatible chat API. Default model ids in `src/server/ai/provider.ts` are only starting points (no network access to provider docs here): set `AI_MODEL_CHAT`, `AI_MODEL_FAST` and `AI_MODEL_EMBED` after checking each provider's current model list. Embeddings are always 768-dimensional (`AI_EMBED_DIM`).

### D-061 AI is off until configured; `mock` is for tests only

With no `AI_PROVIDER` or key every AI surface shows an honest "not switched on" notice and the API returns 503. `AI_PROVIDER=mock` is a deterministic offline model (it reads the real prompt, so CV extraction, tool calls and embeddings are exercised end to end) and is refused when `NODE_ENV=production` unless `ALLOW_MOCK_AI=1`.

### D-062 Quotas, budget and logging are server-side only

`ai_consume_quota` (atomic, service role only) enforces 30 requests/day (Plus = 300 once Phase 8 replaces `ai_daily_limit`). `AI_MONTHLY_BUDGET_USD` is a kill-switch against the logged cost of the month, including embedding calls. Every call writes `ai_messages` (tokens, cost in micro-USD, latency, status) through a service-role RPC; clients have no insert path. Costs come from a price table (`pricing.ts`) overridable with `AI_PRICE_IN_PER_M` / `AI_PRICE_OUT_PER_M`; unknown models use a conservative fallback.

### D-063 Grounding: tools only, links verified at render time

Jobs and courses reach the model only through typed tools that run as the signed-in user (RLS applies). Because a model can still write a made-up URL, the chat UI shows a job or course link only if a tool returned it in that conversation (`stripUnverifiedLinks`); anything else is rendered as plain text. Tested in Vitest and Playwright with a mock model that deliberately invents a job.

### D-064 Skill gap and learning path are deterministic

The skill gap, readiness score and ordered course path are computed in SQL/TypeScript from real job skills and published courses (greedy set cover, 4 h/week estimate). The model only adds an optional short coaching paragraph. This makes the feature testable, cheap and incapable of inventing courses.

### D-065 CV analyzer

PDF (`pdf-parse`) and DOCX (`mammoth`) are read on the server after signature checks (5 MB limit); contact details are scrubbed before the model sees the text; the file is not stored, only the structured result. "Apply to passport" only fills gaps: skills must exist in the catalogue (level 2, self-declared), experiences need a company and a start date, education needs a degree and start year; nothing is overwritten or invented.

### D-066 Embedding worker is a scheduled route, not an Edge Function

Spec 11.1 asked for an Edge Function + cron. Edge Functions cannot be built or deployed here without Docker, and would duplicate the provider code. The worker is `GET /api/cron/embeddings` (Bearer `CRON_SECRET`), scheduled every 15 minutes by `vercel.json` (needs a Vercel plan that allows that frequency, or any external scheduler). Database triggers queue changed jobs, courses, skills and profiles in `embedding_queue`; failures retry up to 5 times. Vector similarity joins `job_match` (0.5 skills, 0.3 vector, 0.1 location, 0.1 recency) only when both embeddings exist; otherwise the Phase 6 formula applies.

### D-067 Job match explanations on cards

`my_job_matches(ids)` returns score and matched/partial/missing counts for a page of jobs; cards show "x of y skills match" and whether the semantic part contributed.

### D-068 Phone scrubbing must not eat year ranges

The first PII regex matched "2019 - 2023" as a phone number. Cameroon mobile numbers are now matched as nine digits starting with 6; international numbers require a `+` or `00` prefix. Covered by a CV test.

### D-070 Payment providers: Notch Pay verified, CamPay written from memory, mock for tests

`PaymentProvider` (spec 12) has adapters for Notch Pay, CamPay and an offline `mock`. The Notch Pay adapter follows the developer docs read on 2026-12-20 (Authorization = public key, `POST /payments`, charge on `/payments/{ref}` with `cm.mtn` / `cm.orange`, `GET /payments/{ref}`, webhook header `x-notch-signature` = HMAC-SHA256 hex with the hash key). The docs contradict themselves on the response envelope and on PUT vs POST for the charge call, so the parser accepts every documented shape and the charge tries PUT then POST. The card channel name could not be confirmed: cards use the hosted `authorization_url` from the initialise call. The CamPay docs could not be fetched (403, JS-only), so that adapter follows CamPay's published API from memory (token, collect, transaction status, JWT-signed webhook query) and must be checked against the current docs on the demo host before it is enabled. Because no webhook is trusted alone, every real-provider webhook is re-verified with the provider status endpoint before fulfilment. `PAYMENT_PROVIDER` picks the primary, `PAYMENT_FALLBACK_PROVIDER` is tried when the primary refuses to start a payment. `mock` is refused when `NODE_ENV=production` unless `ALLOW_MOCK_PAYMENTS=1`; its outcome follows the last two digits of the phone (00 fails, 11 waits for a webhook, 22 cancels).

### D-071 One idempotent fulfilment function

All money state changes go through SECURITY DEFINER functions that only the service role can call: `fulfil_order` (locks the order row, no-op when `fulfilled_at` is set, applies the product, writes the ledger, notifies) and `fail_order` (only from `pending`). Webhooks, the status poll, the reconciliation cron and the late-success path all call the same function, so a duplicate or late event can never fulfil twice. A success that arrives after the buyer cancelled or after a failure still fulfils the order (the provider is the source of truth). `payment_events` has a unique `(provider, event_id)`; a repeated event is skipped only if the first attempt finished (`processed_at`), so a crash between insert and fulfilment is retried by the provider.

### D-072 Ledger and revenue share

Double entry in `ledger_entries`, balanced per order: debit `provider_clearing` (net received) and `provider_fees`, credit `platform_revenue`, or for a course credit 70% to `instructor:{id}` and 30% to `platform_revenue`. The share is applied to the gross price (the platform bears the provider fee). The provider fee is estimated as `PAYMENT_FEE_BPS` (default 2%) because the adapters do not return the real fee; reconcile it against the provider statement. A paid payout debits `instructor:{id}` and credits `platform_cash`. Refunds are not built: a refund is made in the provider dashboard and recorded manually until a later phase (`refunded` status exists).

### D-073 Payouts are manual with separation of duties

Instructors request a payout (minimum 5,000 XAF, MTN or Orange number); available = ledger credits − debits − open payouts, serialised with an advisory lock. Finance approves, sends the money by mobile money outside Carrera, then marks it paid with the transaction reference (which books the ledger). Nobody can decide their own payout (migration 0023). Every decision is audited.

### D-074 Products, credits and featured jobs

`products` holds Plus (2,000 XAF / 30 days), job packs (5 and 20 credits) and a 7-day featured slot; a trigger keeps one product per priced course. Verified organisations keep 10 open jobs free (unverified 3, unchanged); beyond that each posting uses a job credit (`org_job_credits`), recorded on the job (`credit_spent`) so reopening never charges twice. Featured jobs sort first in the default and relevance sorts and carry a badge. Plus raises `ai_daily_limit` from 30 to 300. Prices are seed data in the migration; changing them is a new migration.

### D-075 Payments stay behind `payments_live`

Orders cannot be created while the flag is off, paid courses cannot be published while it is off, and `/admin/payments` switches it (audited). The Playwright payments spec switches it on for its run and does not switch it off again (the desktop and mobile projects run in parallel); after an e2e run set it off in `/admin/payments` until real provider credentials exist.

### D-076 Receipts

Each paid order gets a number `CAR-YYYY-NNNNNN`, a PDF (`/api/receipts/{id}`, RLS decides access) and, when `RESEND_API_KEY` is set and the buyer has an email address, an email with the PDF attached (plain HTML now; React Email templates arrive with Phase 9).

### D-077 Notification delivery is driven by `notifications` rows

Every in-app notification (created by SQL through `notify_user`) records the channels the user wants for its category (`notification_preferences`: applications, interviews, alerts, jobs, payments, messages, account × in-app, email, push). A worker (`GET /api/cron/notifications`, every 5 minutes, Bearer `CRON_SECRET`) claims pending rows (`claim_notification_deliveries`, `skip locked`, 5 attempts) and sends email and web push, so one template and one preference model cover every event. Job alerts keep their own channel list and override the category preferences. Emails use `@react-email/components` (FR/EN, one notification template plus digest, interview with an `.ics` attachment, receipt with the PDF) and Resend with an idempotency key per notification; without `RESEND_API_KEY` or an email address the state is `skipped`. `@react-email/components` 1.0.12 is flagged deprecated on npm in favour of the larger `react-email` package, which is a dev-tool bundle; the components still render correctly and the dependency is isolated to `src/server/email`, so the swap is cheap later.

### D-078 Realtime needs the user's JWT before it subscribes

`@supabase/ssr` joined the Realtime channel as `anon`, so RLS-protected tables refused it ("invalid column for filter"). Client code calls `authorizeRealtime()` (getSession then `realtime.setAuth`) before subscribing; used by the notification bell and the order status page.

### D-079 `/dashboard` existed only in the nav

The "Home" navigation item pointed at `/dashboard` since Phase 1 and nothing served it. It is now a real page (profile completeness, active applications, unread notifications, next interview, courses in progress, matched jobs, quick links). Post-login still lands on `/settings` (D-0xx) because many tests depend on it.

## D-080 — Messaging model (Phase 9b)

- Two conversation kinds: `application` (one thread per application, applicant plus whoever manages the job) and `direct` (only between two people who already share an application or a talent invite, via `can_message`). There is no cold messaging, which keeps harassment and scam outreach out of the product.
- Clients never insert messages. `send_message` (security definer) enforces access, blocks, a 60/min rate limit and creates the notification (`message.new`, category messages; one unread notification per conversation to avoid spam).
- Staff are not members of an application thread until they open or write in it; `can_access_conversation` lets anyone passing `can_manage_application` read it. Opening marks them as a member so read receipts and unread counts work.
- Read receipts use `conversation_members.last_read_at`, streamed through Realtime (`messages` and `conversation_members` are in the publication); the thread also refreshes every 20 s as a safety net for dropped sockets.
- Block is per user and symmetric for messaging (either side blocked means no sending). Reports copy the message text into `reports.details` so moderators see it after the fact.

## D-081 — Admin console, suspension and CMS-lite (Phase 9c)

- All admin writes are security-definer RPCs that check the platform role in SQL and write `audit_logs` (user suspension, role grants, flags, banners, FAQs). The audit viewer is read-only (admin) and the table stays insert-only.
- Suspension = `profiles.suspended_at` (source of truth, audited) plus a Supabase Auth ban (`ban_duration`) set from `src/server/admin/ban.ts` after the SQL check passes. `getCurrentUser()` returns null for suspended accounts so every action and query refuses them; `requireUser()` sends them to `/suspended` (sign-out page) to avoid a sign-in redirect loop. Admins cannot suspend themselves or other admins, nor revoke their own admin role.
- `payments_live` stays under `set_payments_live`; the generic flag RPC refuses that key.
- The landing FAQ moved from static i18n strings to the `faqs` table (seeded in 0033 with the same five entries); banners render in the marketing and app shells. Both are bilingual and editable by admins only.

## D-082 — PWA: hand-written service worker instead of Serwist (Phase 9d)

Serwist's Next integration is a webpack/build plugin; this project builds with Turbopack. A 100-line `public/sw.js` covers the required behaviour (offline page, stale-while-revalidate for static assets, network-first cache of a short list of pages, push and notification click, cache wipe on sign-out) with no build coupling. Registered in production only. If precaching of build assets becomes necessary, revisit with `@serwist/turbopack`.

## D-083 — Analytics: server-side PostHog only (Phase 9d)

No browser SDK: no cookies, no consent banner, no JS cost. Postgres triggers write allow-listed events to `analytics_events` (ids and categories only); `/api/cron/analytics` forwards them to PostHog `/batch` with an HMAC pseudonym as distinct id. Users can opt out (events are dropped, pending ones deleted). Feature flags stay in the database (`feature_flags`, admin console), not PostHog, so they work without a third-party dependency.

## D-084 — Sentry: lazy browser SDK (Phase 9d)

`@sentry/nextjs` is used for server and edge (`src/instrumentation.ts`, only when `SENTRY_DSN` is set) and loaded in the browser lazily on the first error (`src/lib/sentry-browser.ts`) so it never counts against the first-load budget. Events are scrubbed of cookies, headers, bodies and user data. No `withSentryConfig` wrapper (source-map upload is an owner action once a Sentry project and auth token exist).

## D-085 — Nonce CSP makes every page dynamic (Phase 9d)

A per-request nonce requires dynamic rendering, so static prerendering of marketing pages ended; they are served on demand (cheap, no auth work for anonymous visitors). Dev mode relaxes `style-src` and allows `unsafe-eval` for hot reload; production does not. Measured locally on a production build: Lighthouse mobile (4x CPU) performance 80 to 81, accessibility 98 to 100, best practices 100, SEO 92 to 100; first-load module JS is 178 KB gzip against the 170 KB budget (carried over from D-017). Known remaining debt: every page ships the full client message set (about 21 KB of HTML-embedded strings plus academy, jobs, payments and passport namespaces) and the home page hydrates many client components. Scoping messages per route group is the next lever.

## D-086 — Loading skeleton only for the signed-in app group (Phase 9d)

A `loading.tsx` makes Next stream the shell before the page resolves, which commits an HTTP 200 even when the page then calls `notFound()`. Admin and organization routes rely on a real 404 (not discoverable to non-staff, members cannot open owner settings; covered by e2e), so only the `(app)` group, which is private and `noindex`, has a loading skeleton. Admin and org pages render on the server without streaming.

## D-087 — Legal drafts, consent log and support email (Phase 10)

Legal texts are bundled as i18n content and labelled "draft for legal review"; no policy terms were invented beyond what the product does. Acceptance of terms and privacy is required in onboarding and recorded per `LEGAL_VERSION` in the append-only `consents` table; marketing consent is a separate opt-in. Users onboarded before this have no rows (owner can bump the version to force re-consent). Contact address comes from `NEXT_PUBLIC_SUPPORT_EMAIL` so none is hard-coded.

## D-088 — Gig escrow design (Phase 12)

Milestone payments reuse orders, providers and the ledger. A funded milestone credits `platform_escrow`; releasing it debits escrow, credits the worker's `instructor:<id>` account (90%) and `platform_revenue` (10%, `gig_fee_bps`). The worker withdraws through the existing payout flow. Delivered work is auto-released after 7 days (pg_cron hourly). Disputes freeze a milestone until finance releases it or refunds the client; a refund is recorded in the ledger and must be sent to the client by finance through the provider dashboard (provider refund APIs are not integrated). Milestone products are hidden from everyone except the paying client. Commission and the 7-day window are owner-tunable constants; confirm them before launch.

## D-089 — Entrepreneur Hub content policy (Phase 13)

Funding opportunities are never seeded: staff add only opportunities they verified on the official page (link required, "checked on" date shown, past deadlines hidden after 30 days). Investors appear only after staff verification, and only owners of a published startup can request an introduction, which limits spam. Startups are self-published and reportable, and staff can hide them. Starter guides are original, generic content; the owner should review them. Accepted introductions and quoted gig requests unlock direct messaging through `can_message`.

## D-090 — SMS, WhatsApp and USSD channels (Phase 14)

SMS and WhatsApp are opt-in notification channels per category (`notification_preferences.sms/whatsapp`, default off), delivered by the existing worker to the phone number on the profile; the toggles are hidden unless the provider is configured by environment. SMS reuses the Send-SMS adapters (pilot: Android gateway). WhatsApp uses the Cloud API: approved template when `WHATSAPP_TEMPLATE_NAME` is set (required outside the 24h window), free text otherwise. The bot (`/api/bot/whatsapp`, HMAC-verified with the app secret) and the USSD callback (`/api/bot/ussd`, secret in the URL because aggregators cannot set headers) only expose public job data and a STOP command; they match a sender to an account by phone digits and never reveal private data. STOP switches SMS/WhatsApp off and pauses alerts. Delivery code is verified against mocks only: no live provider account exists yet (see LAUNCH.md).

## D-091 — Additional locales (Phase 14)

`pt` and `ar` are routable beta locales. They ship only core namespaces (navigation, shell, auth, errors, consent, notifications, hero) and fall back to English for everything else via deep merge in `src/i18n/request.ts`. `ar` sets `dir="rtl"`. `i18n:check` requires fr/en parity, and for beta locales only forbids unknown keys and placeholder mismatches. Database enums (`profiles.locale`, course language) stay fr/en; users on a beta locale get fr/en content and emails. Translations are machine-drafted and need native review before being advertised.

## D-092 — Native app deferred (Phase 14)

See `docs/NATIVE_APP_EVALUATION.md`: stay on the PWA, optionally wrap it as a Trusted Web Activity, and build native only when measured triggers are met.

## D-093 — Pre-launch security audit (migration 0043)

Fixed: push endpoints restricted to real push services (Zod + CHECK), `can_message()` answers only for the caller's own relationships, lesson `media_path` must sit inside its course folder (trigger) and signed-URL helpers reject `..`, CV parsing gets a per-user limit and 10 s timeout, AI chat bounds the whole context window (24 kB), auth redirects use `NEXT_PUBLIC_SITE_URL` instead of the request `Origin`, `safeNext` rejects control characters.
Accepted / owner follow-up: paid amount and currency are not compared with the order on provider verification (amount is server-set at checkout; adding the check needs the exact provider response fields verified against each live sandbox). IP-level rate limiting for `/api/*`, OTP and magic-link resend belongs in the Vercel WAF. Org attestations grant `org_verified` skills without user consent (intended design; revisit if abused).

## D-094 — Sister platforms: ACADEXXA and One Village (migration 0044)

Findings: ACADEXXA (app.acadexxa.online, run by ZTF University Institute) has no public API, but a public `sitemap.xml` with every course and a certificate verification page that takes a code with no URL parameter. One Village (www.onevillage.site) currently serves only a title page: no feed, no API, no SSO. So the integration is link-based and honest about what each side exposes:

- ACADEXXA catalogue is mirrored into `partner_courses` by `/api/cron/partners` (daily, CRON_SECRET) from the sitemap; titles are enriched from course pages (12 per run). Courses open on ACADEXXA with `utm_*` attribution; they are never presented as Carrera courses. Fixed origin and `redirect: "error"` keep the fetch SSRF-safe.
- Users declare ACADEXXA certificates (`external_certificates`, owner-only RLS). They are labelled "declared" with a link to ACADEXXA's verify page; Carrera never signs or counts them as verified evidence.
- One Village is surfaced through banners on Jobs, Gigs and the landing page and footer. When it publishes a feed or API, add an adapter beside `src/server/partners/acadexxa.ts`.
- Outbound hosts are allow-listed in `src/lib/partners.ts`; `NEXT_PUBLIC_ACADEXXA_URL` / `NEXT_PUBLIC_ONEVILLAGE_URL` may override only to those hosts.
  Single sign-on and credential syncing need partner-side OAuth/API support: owner action, see LAUNCH.md section 10.

## D-095 — Client messages are scoped per route group (performance)

The root layout ships only header/footer/error strings; `(app)`, `(org)`, `(admin)` use the full set via `ClientMessages full`, `(auth)` and the public pages list the namespaces their client widgets use. Landing HTML fell from about 223 KB to 167 KB (dev, uncompressed). New client components must be covered by their group's namespaces.

## D-096 — Scheduled jobs run from GitHub Actions (Vercel Hobby)

Vercel Hobby rejects crons more frequent than daily, so `vercel.json` has no crons and `.github/workflows/cron.yml` calls `/api/cron/{notifications,analytics}` every 5 minutes, `payments` and `embeddings` every 15 and `partners` daily, using the `SITE_URL` and `CRON_SECRET` repository secrets. GitHub schedules are best-effort (they can be delayed several minutes). On Vercel Pro, restore the crons in `vercel.json` and delete the workflow.

## D-097 — Secret staff sign-in link (password, platform roles only)

The app signs users in with phone OTP, email link or Google. For the platform owner a hidden password sign-in lives at `/[locale]/staff/<ADMIN_ACCESS_TOKEN>`: wrong token is a 404 (constant-time compare), the form needs a Turnstile token, attempts are throttled (5 per 15 min per IP+email), every failure shows the same message, and an account without a platform role is signed out immediately. The URL token is obscurity, not the control: the password, captcha and role check are. Prefer the email link for everyday use and rotate the password after sharing it anywhere.

## D-098 — Rebrand to Carreraa (carreraa.site) and staff two-factor

User-facing name is now Carreraa (UI, emails, PDFs, manifest, bot texts, Android/iOS identifiers `site.carreraa.app`); code identifiers, repo and database names are unchanged. Migration 0045 rewrites stored FAQ copy. Staff sign-in is two-step: password (no session created) then an emailed 6-digit code, tied together by an HMAC-signed 10-minute httpOnly cookie keyed with `ADMIN_ACCESS_TOKEN`. `ADMIN_2FA=off` falls back to password only for the period before custom SMTP exists.

## D-099 — Staff second factor uses app-sent codes, not Supabase email

Supabase cannot carry a code on the free plan (no template edits, built-in sender limited). The staff code is generated server-side, stored as a salted SHA-256 in `staff_login_codes` (service role only), emailed through Resend and consumed once. After both factors a one-time admin-generated magic-link token is exchanged by the server for the session. Limit: a password-only session can still be obtained by calling Supabase Auth directly; the app-level gate protects the staff UI path, so keep the password long and unique and consider Supabase TOTP MFA for DB-level enforcement.

## D-100 — Public discovery pages and LinkedIn-style network suggestions

Added read-only public pages that use existing RLS (no new table): `/openings` (anonymous `search_jobs`), `/companies` and `/company/[slug]` (verified organizations only), `/salaries` (median/range per contract type from published jobs that show pay, XAF, at least three samples per type). Job pages suggest ACADEXXA courses matching the job's skills (link-out). Migration 0047 adds `people_you_may_know()`: suggestions from mutual connections and shared skills, public active profiles only, excluding blocked, connected and pending people. A profile-view counter ("who viewed you") was deliberately not added: it needs a privacy design (visibility, retention) first.

## D-101 — Written recommendations need a connection and the recipient's approval

Migration 0048 adds `recommendations` (author, recipient, relationship, 30–1200 chars). Only accepted connections can write one (5 per day), a rewrite returns it to pending, and it appears on the public profile only after the recipient accepts (`public_recommendations()`). Both people can delete it; reads are limited to author, recipient and admins. The recipient is notified in-app.

## D-102 — Post reactions extend post_likes

Migration 0049 adds a `reaction` column (like, celebrate, insightful, support) to `post_likes` instead of a new table, so existing likes stay valid. `react_post()` sets, switches or removes (same reaction again) the caller's reaction; `post_reactions()` returns per-post counts and the caller's own reaction. Feed and post queries merge these in; `get_feed`/`get_post` are unchanged.

## D-103 — Email one-time code is the default sign-in for everyone

Sign-in and sign-up are one flow: enter an email, receive a 6-digit code through Resend, enter it. First use creates the account. Codes reuse `staff_login_codes` (migration 0050 adds `purpose` so a public code can never satisfy the staff second factor): salted SHA-256, 10 minutes, 5 wrong guesses lock it, at most 4 codes per address per 10 minutes plus per-IP throttles, older codes are retired when a new one is issued. The session is minted server-side (admin `generateLink` then `verifyOtp`). If the code email cannot be sent (Resend down or the `carreraa.site` domain not yet verified) the app falls back to Supabase's sign-in link email so nobody is locked out. Phone code and Google stay as alternatives; Google needs the owner steps in LAUNCH.md. Captcha is not applied to the code flow while Turnstile is unconfigured; throttling is the control.

## D-104 — Profile views: signed-in only, once a day, private browsing, 90-day retention

Resolves the open item in D-100. Migration 0051: `profile_views` has no client policies; `record_profile_view()` logs a signed-in visit to a public, active profile (not self, not blocked) once per viewer per day and purges rows older than 90 days; `my_profile_views()` returns the distinct count and up to 30 named viewers. A viewer who sets `visibility.views = private` (Passport, Privacy) is counted but never named. Anonymous visitors are not recorded at all. The privacy policy text should mention this before launch (legal review item).

## D-105 Admin management, AI manager and Carreraa AI (2026-12-26)

- **AI keys in the admin console.** Provider API keys (Google, OpenAI, Groq, OpenRouter) can be saved by admins in `/admin/ai`. They are stored AES-256-GCM encrypted in `ai_provider_keys` (service role only, no client policies). The encryption key is derived (HKDF) from `AI_SETTINGS_SECRET`, else `CREDENTIAL_SIGNING_KEY`, else `ADMIN_ACCESS_TOKEN`; it never reaches the database. Rotating that secret makes saved keys unreadable and they must be re-entered. A saved key overrides the environment key. Keys are never sent back to the browser (only the last 4 characters).
- **Runtime settings.** `ai_settings` (one row) holds the active provider, chat/fast model overrides, monthly budget and the public-bot switch and daily limit. `aiRuntime()` caches it for 30 s; `provider.ts` helpers became async. Environment variables remain the fallback.
- **Carreraa AI (front page).** `/api/ai/guide` needs no sign-in. With a provider it streams plain text from a system prompt that carries the whole knowledge base (`src/server/ai/knowledge.ts`) plus real jobs and courses found for the question (no tools, no invented listings). Without a provider, when the visitor's daily free questions (hashed-IP counter in `public_ai_usage`) or the monthly budget are used up, it answers from the same knowledge base and interest-based orientation, with real job/course links. The chat panel is loaded lazily to protect the first-load JS budget.
- **Admin.** New statistics page (`admin_stats`), user directory with filters, paging and a detail page (`admin_list_users`, `admin_user_detail`), and announcements (`admin_announce`: in-app notification to an audience, admin only, audited, 5 per day).
- **Auth.** Signed-in users and finished sign-ins now land on `/dashboard` (was `/settings`).

## D-106 Native mobile shell (2026-12-26)

- Below the `md` breakpoint the signed-in app mimics a native app: bottom tab bar with a More sheet, app bar with back navigation, swipe rails instead of long lists, push opt-in prompt and app-icon badge. Desktop layout is unchanged. Still a PWA (no new store wrapper). The push prompt only appears in the installed app (or after the install banner is dismissed) and only when VAPID keys are configured; owners must set the VAPID env vars in Vercel for push to work.

## D-107 Guest-first mobile and RPC hardening (2026-12-26)

- The PWA `start_url` is `/discover`. Visitors browse jobs, courses and employers freely on the installed app; members are sent to the dashboard by a client check of the Supabase auth cookie (a UI hint only, route protection stays in `proxy.ts` and RLS).
- Postgres grants EXECUTE on functions to PUBLIC by default. Migration 0055 closes the member-only RPCs to anon. New functions are private by default (`alter default privileges ... revoke execute ... from public, anon`); a migration that needs a function callable by visitors or by RLS must grant it explicitly.

## D-108 Real data only, and admin-managed partner links (2026-12-27)

- **No seeded data on the live site.** All demo users, the two `demo-` organisations (and so every demo job and course), demo groups, hub rows, gig quotes and two orphan chats were removed from production with `scripts/unseed-demo.mjs`, plus leftover `e2e-group-*` test groups. `seed-demo.mjs` now refuses to run against the production project unless `ALLOW_PROD_SEED=1`. The three hub guides written as editorial content stay.
- **One Village has no jobs feed**, only public pages of verified service providers (`/p/<id>` in its sitemap). Carreraa therefore mirrors those as "services" (daily sync, link-out only) and lets admins post jobs by hand that are applied for on One Village (`partner_listings`, kind `job`). Only `https` links on the partner's own domain are accepted (checked in Zod and again by `isPartnerUrl` when rendering) and every outbound link carries UTM attribution.
- **ACADEXXA catalogue control.** `partner_courses` gains `source` (sync/admin) and `hidden`. The sync never retires or un-hides admin choices; admins can add a course by URL, hide any course, and run both syncs on demand.
- **Writes go through RLS, not the service role.** Admin actions use the signed-in admin's client; policies require `is_admin()`. Synced rows cannot be deleted, only hidden. Every change is written to the audit log.

## D-109 Prompt delivery, takedown, support inbox, logos (2026-12-31)

- **Delivery does not depend on the scheduler.** GitHub runs the 5-minute workflow about every 6 hours. `authedContext()` now calls `kickDelivery()`, which sends pending emails and pushes with `after()` once the response is sent. Because runs are frequent, failed rows back off (5, 20, 45, 80 minutes) in `claim_notification_deliveries`. The workflow calls every endpoint on each run; two daily Vercel crons are the fallback.
- **One takedown function.** `remove_content(type, id, reason)` serves both reports and `/admin/live`. It always needs a reason, tells the owner and is audited. Users are suspended, never "taken down".
- **Support without a table grant for visitors.** `create_support_ticket` is service-role only, so the user id and the rate-limit key (salted hash of the address, 5 a day) cannot be forged. Replies are emailed by the server; staff are told when the email did not go out.
- **Logos** live in the public `org-assets` bucket under the organisation id; a check constraint stops one organisation from pointing at another's file. SVG is refused.
- **Certificate PDFs** are printable copies. They are generated on request only while the credential is valid, and never cached, so a revoked one stops at once.

## D-110 Editing network content and photos in posts (2026-12-31)

- **Photos are shrunk on the device.** Redrawing saves mobile data and drops hidden camera details such as the GPS position. A file the browser cannot read is refused rather than sent as is. The server still checks the real file type and size.
- **Public bucket, owned rows.** `post-media` is public like avatars, so a photo in a post can be opened by anyone who has its unguessable link. `post_photos` rows are written only by `create_post` and `update_post`, which require the file to exist in the author's own folder. Uploads are capped at 100 a day per member.
- **One sweep deletes files.** `unused_post_photos()` (service role) decides which files no visible post uses. It runs after a deletion or takedown and with every notifications worker run.
- **Posts need text**, also with photos: moderation lists, reports and notices rely on it.
- **Attendee notices come from a trigger** on `events`, so cancellation by a moderator is covered too. Wording and capacity changes are silent; more than 5 time or place changes a day are refused.
- **Deleting a group deletes its posts**, from all members, and keeps its events without a group. The address of a group never changes when it is renamed. Transfer of ownership is not built.

## D-111 Replies, mentions and files in messages (2026-12-31)

- **One level of replies.** Answering a reply joins the same thread; the person answered is still told, and named with a mention.
- **Mentions are plain text.** `@handle` stays in the text; the same rule in SQL (`mentioned_handles`) and TypeScript (`src/lib/mentions.ts`) finds it. Only public profiles become links. Only public profiles and the writer's own connections are notified, at most 5 per text, never across a block.
- **Message files go from the browser straight to storage**, because Vercel refuses request bodies above 4.5 MB. The bucket is private; storage policies allow participants only. The server reads the first bytes of the stored file before the message is sent, size and type come from storage, and members can neither replace nor delete a file, so it cannot be swapped afterwards.
- **Links to files last one minute** and are issued by `/api/messages/files/[id]`, which checks access each time.
- **Moderators do not see message files.** A report carries the text and the file name only; private conversations are not opened to staff.
- **No virus scan.** Files are limited to PDF, DOCX and photos (checked by content) and documents are always downloaded, never opened on our domain.

## D-112 Files above 4.4 MB go straight to storage (2027-01-01)

- **One helper on each side.** `uploadFile()` (`src/lib/upload-client.ts`) sends, `acceptUpload()` (`src/server/uploads.ts`) verifies; both read the same table of buckets, sizes and types (`src/lib/uploads.ts`). Storage policies, unchanged, decide who may write where. Small images (avatars, logos, portfolio, post photos) still pass through server actions.
- **Plain request instead of the storage library**, because only `XMLHttpRequest` reports progress. A broken connection means starting again; resumable upload would need another dependency and is not built.
- **Analysed CVs are temporary.** They pass through `<user>/tmp/`, are deleted once read, and any left by a closed page go within the next cleanup run after an hour.
- **Cleanup deletes only what no row refers to**, older than a day. A new table that stores file paths in one of these buckets must be added to `unused_uploads()`, or its files will be deleted.

## D-113 Duplicating jobs and exporting applicants (2027-01-01)

- **A copy is a filled form, not a stored row.** `/org/<slug>/jobs/new?from=<job>` reads the source under the recruiter's own rights. No draft is left behind if they change their mind, and no database change is needed.
- **Export through one logged function.** `export_job_applicants()` returns only what recruiters already see one applicant at a time, phone included, and writes `job.applicants_exported` with the number of people to the audit log, because the file leaves the platform. CVs, private notes, and people who withdrew or are deleting their account are not in it.
- **CSV details.** Text that a spreadsheet would run as a formula gets a leading apostrophe, since applicants write part of the file. French files use ";" because Excel in French expects it.
