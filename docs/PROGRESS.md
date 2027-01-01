# Progress

## Job tools: filters on phones, duplicate, export — 2027-01-01

- **Filters on phones and tablets**: a "Filters" button with the number in use opens a bottom sheet with every filter and the sort order; "Show jobs" stays in reach. Filters in use are chips that can be removed one by one, on every screen size. A new keyword keeps the filters.
- **Duplicate a job**: from the job list or the job page. Opens the form filled with the content, skills and screening questions; nothing is stored until the draft is saved. Not offered for refused jobs, which are edited and sent again.
- **Export applicants to CSV**: from the pipeline page, for owners, admins and recruiters. One column per screening question; opens in Excel in both languages. People who withdrew are left out. Each export is recorded in the audit log.
- Fixed: on phones the partner banner squeezed its text into a column one word wide.
- DB: migration 0063 and `export_applicants.test.sql` (12 checks). Not applied to production yet.
- Checks: typecheck, lint, 150 unit tests and build pass. Search page and copied form rendered in a browser at 360px (FR light, EN dark) and 1280px (EN dark): no overflow, no serious accessibility issue. Signed-in use and a real export not exercised (no test account).

## Large uploads fixed — 2027-01-01

- CVs (5 MB), assignment files (10 MB), organisation documents (10 MB each) and course media (50 MB) now go from the browser straight to storage, so the promised sizes work. The server checks the stored file by content, size and folder before using it, and removes refused files.
- Course media shows upload progress. Assignment files are now checked when the work is submitted, not only when uploaded.
- CV analysis: the file is deleted as soon as it is read, before the analysis starts.
- Cleanup now covers every bucket with members' files: abandoned uploads, and the CVs, photos and documents of purged accounts, which used to stay in storage for ever.
- DB: migration 0062 and `unused_uploads.test.sql` (9 checks), passed in CI and against production (rolled back); applied to production on 2027-01-01.
- Checks: typecheck, lint, 142 unit tests and build pass. Forms exercised in a browser at 360px against a simulated storage server (4.8, 9 and 20 MB files, wrong type, too large). Not exercised against real storage while signed in (no test account).

## Replies, mentions and files in messages — 2026-12-31

- **Replies**: every comment can be answered; threads stay one level deep. A removed comment with replies shows an empty shell without its text or author.
- **Mentions**: typing "@" and two letters suggests people (keyboard and touch). Mentions of public profiles are links in posts and comments.
- **Notices**: post authors are now told about comments (nobody was before), commenters about replies, and members when they are mentioned. One notice per person per comment, and none while an earlier one of the same kind on that post is unread.
- **Files in messages**: one PDF, DOCX or photo per message, up to 10 MB, only visible to the people in the conversation. Photos are shrunk first and shown in the thread.
- **Upload limit fixed**: every upload form failed above 1 MB (the framework default), although the forms promise 3 to 50 MB. The limit is now 4.4 MB. Larger files still fail in the older forms (D9 in INVENTORY).
- DB: migration 0061 and `replies_files.test.sql` (34 checks), passed against production (rolled back); applied to production on 2026-12-31.
- Checks: typecheck, lint, 136 unit tests and build pass; pgTAP passes in CI. Components rendered in a browser with sample data at 360px (FR, light) and 1280px (EN, dark): no overflow, no serious accessibility issue. Real sign-in, upload and sending not exercised (no test account).

## Editing posts, events and groups; photos in posts — 2026-12-31

- **Posts**: a "⋯" menu lets the author edit text and photos (post shows "Edited") or delete after a confirmation.
- **Photos**: up to 4 per post with an optional description each. Photos are shrunk in the browser (longest edge 1600px, 800 KB at most) before sending. Grid in the feed, large viewer on tap.
- **Events**: the host can edit until the event ends. People who answered are told when the time, place or link changes, and now also when an event is cancelled (nobody was told before). Capacity cannot drop below the people going.
- **Groups**: the owner can edit or delete. Owners no longer see a Leave button that could only fail.
- **Files**: photos of deleted or removed posts, deleted groups, purged accounts and abandoned drafts are deleted from storage by one sweep.
- **Data download** now includes posts, comments and hosted events.
- DB: migration 0060 and `network_editing.test.sql` (35 checks). Passed in CI and against production (rolled back); applied to production on 2026-12-31.
- Checks: typecheck, lint, 132 unit tests and build pass. New components rendered in a browser with sample data at 360px (FR, light) and 1280px (EN, dark): no overflow. Real sign-in, upload and saving not exercised (no test account).

## Full scan and round one of fixes — 2026-12-31

- New `docs/INVENTORY.md`: defects, owner items and missing features in order.
- Help centre `/help` with contact form, `/admin/support` inbox, `/admin/live` content control, takedown for every reported content type, organisation logos, certificate PDF, prompt email and push delivery, scheduler and partner sync repair.
- DB: migrations 0057-0059 and `moderation_support.test.sql` (20 checks). Validated in the CI Docker database and applied to production on 2026-12-31.
- Checks: typecheck, lint, i18n (2819 keys), 129 unit tests and build pass; pgTAP passes in CI. Help page checked at 360px and 1280px (no overflow, no serious axe issue). Admin and organisation screens not opened in a browser.

## Honest empty states for a real-data site — 2026-12-28

- Openings shows "Be the first to post a job" (post a job / browse courses) when the platform has no jobs yet, instead of a misleading no-match message. Discover gets a "Hiring in Cameroon?" card to /org/new. EN+FR. Checked at 360px: no overflow. Tests 120, build green. No DB change.

## Real data only, partner links and admin rework — 2026-12-27

- **Cleanup (production)**: removed every seeded record (8 demo accounts, 2 demo organisations with all their jobs and courses, demo groups, hub rows, gig quotes, orphan chats) and leftover e2e test groups. The site now holds only real accounts. `seed-demo` refuses to run on production.
- **Partners**: new `/admin/partners` page. Post a job that candidates apply for on One Village (https links on onevillage.site only, optional closing date, auto-hidden when expired), add an ACADEXXA course by link, hide any partner course or provider, and sync both partners on demand. Public rails: partner jobs on Discover, Openings and Jobs; verified One Village providers on Discover and Gigs. The daily cron now syncs both partners.
- **Admin dashboard**: "Needs attention" queues (organisations, jobs, courses, reports) with an all-clear state, quick actions, partner counters, grouped KPIs. Admin navigation is grouped on desktop and a swipe rail on phones with 44px targets and a sticky header.
- DB: migration 0056 (`partner_listings`, `partner_courses.source/hidden`, `admin_partner_stats`) + pgTAP `partner_listings.test.sql`.

## Social and local pass, more native mobile — 2026-12-26

- **Feed (phones)**: "Share something with your community" pill plus a floating write button open the composer in a bottom sheet; desktop keeps the inline composer. Reactions pop and vibrate.
- **Local pulse** (dashboard and feed): live counts of jobs open in the member city, upcoming events and people to meet, each linking into the community. **People you may know** swipe rail with one-tap connect.
- **Dashboard** greets by time of day in Cameroon (Bonjour / Bon après-midi / Bonsoir).
- **Native feel**: the app bar hides when scrolling down and returns on the first upward flick. Discover gets a WhatsApp invite button.
- No DB change. Signed-in screens not opened in a browser (no test session).

## Guest-first mobile, Discover, security hardening — 2026-12-26

- **No login wall on phones.** The installed app now opens on Discover (`/discover`) for visitors and on the dashboard for members. Phones and tablets get the native tab bar on every public page (Discover, Jobs, Courses, Employers, Join). Sign-in is only asked when someone applies, enrols or saves (existing `next=` flow).
- **Discover**: search, Cameroon city chips (public board now filters by city, e.g. `/openings?city=Douala`), fresh jobs, popular courses, verified employers, ACADEXXA courses, join card. Job cards show a pulsing New badge for jobs under 3 days old and a WhatsApp share button. Sections glide in on scroll (CSS scroll-driven, reduced-motion safe).
- **Security**: migration 0055 revokes EXECUTE from anon on member-only security-definer RPCs and from API roles on trigger functions, and makes new functions private by default; pgTAP revoke_anon_rpc.test.sql. Audit: RLS on every public table, every security-definer function pins search_path, `pnpm audit --prod` clean, CSP nonce + HSTS + frame/referrer/permissions headers confirmed on production, cron and bot endpoints use constant-time secret checks, JSON-LD output escaped.

## Phone rebuild of the public site — 2026-12-26

- Measured at 360px: landing page went from about 8,800px tall to about 4,700px. Compact hero (smaller title, 3-line intro, short photo banner, one primary button, install buttons side by side), pillars and how-it-works as swipe rails, employer/institution photos and long intros hidden on phones, phone mockup hidden, tighter section spacing, 2-column footer.
- New sticky Get started / Sign in bar on phones (appears after the hero, hides near the footer). Carreraa AI launcher is an icon-only round button on phones.
- Courses: filters in a 2-column grid, shorter course images on phones.
- No DB change. Checked with Playwright screenshots at 360px (home, courses, jobs, salaries, companies, sign-in): no horizontal overflow.

## Responsive and native-feel pass — 2026-12-26

- Tablets now get the native shell too: tab bar, app bar and More sheet apply below 1024px (sidebar only on desktop); the sheet is centred and wider on tablets.
- Global phone/tablet polish: compact page titles, tables scroll sideways, no horizontal overflow, 16px form fields (no iOS zoom), jobs section links as a swipe rail, thin route progress bar on in-app navigation.
- No DB change. Signed-in screens not opened in a browser (no test session).

## Native mobile app feel — 2026-12-26

- Phones and tablets (below `md`) now use a native-style shell: app bar with logo + section title and a back arrow on deeper pages (`MobileBar`), a five-tab bottom bar (Home, Jobs, Learn, Network, More) with unread badge and tap-active-tab-to-scroll-top, and a "More" bottom sheet with every area as an icon grid plus language and theme (`MoreSheet`). The old overflow menu was removed.
- Dashboard is compact on phones: two-up stat tiles, swipe rails for courses, jobs and quick actions instead of long vertical lists, shorter hero.
- Push: first-run prompt inside the installed app (`PushPrompt`), shared `push-client`, unread count on the app icon (Badging API), richer notification (vibration, re-notify by tag), service worker v2 caches dashboard and network for offline reading. Manifest shortcuts for Network and Assistant.
- Unit tests for the route helpers. No DB change. Signed-in screens were not opened in a browser (no test session available).

## New-course notifications — 2026-12-26

- Migrations 0053 and 0054: a `courses` notification category (own switch in Settings, Notifications) and `notify_new_courses()`, run by the 5-minute notification cron. A newly published Carreraa course or a new ACADEXXA course goes to members whose skills match or who chose a learning goal, at most one a day each. Existing catalogue is not announced. pgTAP course_alerts.test.sql added. EN+FR.

## Admin management, AI manager and Carreraa AI — 2026-12-26

- Migration 0052 (ai_settings, ai_provider_keys, public_ai_usage, admin_stats, admin_list_users, admin_user_detail, admin_announce) with pgTAP admin_management.test.sql. Applied to the linked project, types regenerated, pgTAP passed.
- Admin: AI manager (encrypted keys, provider/model, test button, budget, public-bot switch), statistics, user directory + detail, announcements. EN+FR.
- Carreraa AI widget on all public pages, knowledge base + career orientation, works without an AI key.
- Auth: dashboard is the landing page after sign-in.

## Privacy policy: profile views — 2026-12-25

- Added a Profile views section (90-day retention, private browsing) to the privacy policy, EN+FR. Still a draft for legal review.

## Application tracker — 2026-12-25

- /applications now shows a stage summary (applied → hired), filter tabs (in progress, all, not selected, withdrawn) via ?status=, and a filtered empty state; EN+FR. typecheck, lint, i18n (2418 keys), 100 unit tests and build pass. No DB change.

## Who viewed your profile — 2026-12-25

- Migration 0051, pgTAP profile_views.test.sql passed on the linked project; Passport section, private-browsing setting, EN+FR.

## Email-code sign-in and career guide — 2026-12-25

- Sign-in is now email + 6-digit code (also creates the account), with link fallback; migration 0050; Google button shown first when enabled; phone kept as a second tab.
- Career guide on /assistant: pick a goal (job, learn, network, business, gigs) and get real jobs, courses (Carreraa + ACADEXXA) and next steps without an AI key.

## Reactions and header navigation — 2026-12-24

- Post reactions (migration 0049, pgTAP post_reactions.test.sql passed on the linked project), reaction buttons on posts, EN+FR.
- Public pages in the header nav (fits 1024px and 1280px), loading skeletons.

## Written recommendations — 2026-12-24

- Migration 0048, pgTAP recommendations.test.sql (passed on the linked project), Passport review section, public profile section and form, EN+FR, unit tests.

## Public discovery, ACADEXXA prep and network suggestions — 2026-12-24

- Public pages: /openings, /companies, /company/[slug], /salaries; invite card on the dashboard; footer and sitemap entries.
- ACADEXXA: job pages suggest matching free courses. Fixed a 500 on /j/[id] caused by a bad company link.
- Network: People you may know (migration 0047, pgTAP people_you_may_know.test.sql passed on the linked project).
- Verified: typecheck, lint, i18n, 96 unit tests, build; CI green on each push.

## Rebrand, staff 2FA and native feel — 2026-12-22

- Rebrand to Carreraa (carreraa.site), migration 0045, Supabase site URL and redirects updated.
- Staff sign-in: password + emailed code (needs SMTP), `ADMIN_2FA` switch.
- Mobile: hero Android/iPhone install buttons, in-app install banner, offline banner, press feedback, page entrance.

## Partners and performance — 2026-12-21

- ACADEXXA: catalogue sync cron, partner course cards in the course catalogue, declared certificates in the Passport (migration 0044, pgTAP `partners.test.sql`, unit tests). One Village: banners on Jobs, Gigs, landing and footer.
- Performance: client messages scoped per route group (landing HTML 223 KB to 167 KB in dev).
- Verified: typecheck, lint, i18n, 96 unit tests, build, public e2e (32).

## Soft redesign — 2026-12-21

- Softer tokens (radius, background, borders), new utilities: aurora gradient blobs, glass, text-gradient, soft shadow, section wash.
- Landing hero now shows three youths working together; photos permuted across pillars, employers, institutions, app and CTA sections; auth and dashboard use gradient photo panels.
- Verified: typecheck, lint, i18n:check, 90 unit tests, public e2e (28) and build green.

## Responsive redesign and installable apps — 2026-12-21

- Layout: app and marketing containers widened and left-aligned (no more narrow centered column); card lists become two columns on large screens; landing page redesigned (split hero with app preview, two-column FAQ, split CTA).
- Apps: "Carrera in your pocket" section with Android and iPhone download buttons (browser install prompt / Add to Home Screen steps, store links via NEXT_PUBLIC_PLAY_STORE_URL, NEXT_PUBLIC_ANDROID_APK_URL, NEXT_PUBLIC_APP_STORE_URL). Manifest with shortcuts, standalone launch goes straight to the dashboard, safe-area and native-feel CSS, assetlinks endpoint. Android TWA and iOS Capacitor wrapper configs plus build guide in docs/MOBILE_APPS.md.
- Not verifiable here: store builds need owner keys and accounts (LAUNCH.md section 7). Signed-in screens were not screenshot-reviewed; data-creating e2e specs were not re-run because the only database is now production.

## Phase 14 — Messaging channels, locales, native evaluation — 2026-12-21

**Status:** complete in staging; live providers are owner actions (LAUNCH.md section 6).

- Migrations 0041/0042: opt-in `sms`/`whatsapp` preferences and delivery states, worker claims them, job alerts honour the opt-in, bot lookup RPCs (service role only).
- Worker delivers SMS (Send-SMS adapters) and WhatsApp (Cloud API, template or text); settings show the columns only when configured.
- WhatsApp bot (`/api/bot/whatsapp`, signature-verified; EMPLOIS/JOBS, STOP, AIDE/HELP) and USSD menu (`/api/bot/ussd`).
- Locales: `pt` and `ar` (RTL) beta with English fallback; i18n check adapted (D-091). Native app evaluation: docs/NATIVE_APP_EVALUATION.md (D-092).
- Mobile e2e re-run: academy, notifications, organizations, network, hub and gigs all pass on the mobile project. Root causes were real: the Phase 11-13 header icons overflowed 360px (page zoomed out, clicks missed), now a More menu; notification prefs became per-category cards; e2e selectors scoped to own rows.
- Tests: pgTAP notifications (17), Vitest bot/signature/merge (90 unit tests total).

## Phase 13 — Entrepreneur Hub — 2026-12-21

**Status:** complete in staging.

- Migration 0040: curated resource library (3 original starter guides, FR/EN), funding opportunities (curated only, no seeded data), startup showcase with moderation, co-founder profiles, investor profiles with admin verification, introduction requests (accepted introductions unlock messaging).
- UI: `/hub` (resources, funding, startups, co-founders, investors, introductions) and `/admin/hub` (content CMS, investor queue, startup moderation).
- Tests: pgTAP `hub.test.sql` (18), Playwright `hub.spec.ts` (three users, axe).

## Phase 12 — Gigs marketplace — 2026-12-21

**Status:** complete in staging.

- Migration 0039: service listings, quote requests, quotes with up to 5 milestones, escrow-style milestone payments through the existing orders pipeline (new product kind `gig_milestone`, ledger account `platform_escrow`), release with 10% commission into the worker's existing earnings account (payouts unchanged), delivery, disputes resolved by finance, 7-day auto-release (pg_cron), reviews with rating aggregates.
- UI: `/gigs` (browse, listing detail, quotes and jobs, my listings), `/admin/disputes`; checkout and order pages handle milestones.
- Tests: pgTAP `gigs.test.sql` (20, includes ledger balance), Playwright `gigs.spec.ts` (two users, mock mobile money, axe).

## Phase 11 — Workforce Network — 2026-12-21

**Status:** complete in staging.

- Migrations 0037 and 0038: connections, follows, feed (posts, likes, comments), open groups, events with RSVPs and capacity, Q&A with accepted answers, mentor profiles and session booking, generic content reports. All writes go through rate-limited, block-aware RPCs; reads expose only name, handle and headline of people who took part.
- Connections and confirmed mentorship now allow direct messaging (`can_message`).
- UI under `/network` (feed, people, groups, events, questions, mentors), network entry in sidebar and mobile header, EN and FR strings, loading-free server pages with empty and error states.
- Notifications for connection requests, answers and session updates.
- Tests: pgTAP `network.test.sql` (25), Playwright `network.spec.ts` (axe-checked).

## Phase 10 — Launch prep — 2026-12-20

**Status:** code complete; owner-only items are in `docs/LAUNCH.md`.

- Legal pages (`/legal`, terms, privacy, cookies, employers, community) in EN/FR, marked as drafts for legal review, linked from footer, sign-in and sitemap.
- Consent log: onboarding requires accepting terms and privacy (stored in append-only `consents`, versioned by `LEGAL_VERSION`); optional marketing opt-in toggle in settings.
- `docs/LAUNCH.md`: production, auth, payments, legal, content and beta checklist.
- Tests: unit consent test; e2e legal (pages, axe, 404, sitemap), a11y, organizations onboarding pass on desktop.

## Phase 9 — Notifications, messaging, admin, hardening & PWA — 2026-12-20

**Status:** complete in staging. Items that need owner accounts or dashboard access are listed under "Owner actions".

### Delivered

- **9a Notifications:** per-category channel preferences (in-app, email, push), React Email templates (EN/FR), delivery worker (`/api/cron/notifications`, 5 min), live bell with Realtime toast, web push (VAPID) with an enable/disable control, dashboard home page. Migrations 0024 to 0026.
- **9b Messaging:** application threads and relationship-gated direct conversations, `send_message` RPC (access, block check, 60/min limit, one unread notification per thread), read receipts through Realtime, block and report (message text copied into the report), inbox and thread UI with header unread link, "Message" buttons in the ATS drawer and applications. Migrations 0027 to 0030.
- **9c Admin console:** KPI overview, user search with suspend/reinstate (audited, Auth ban) and platform-role grants, feature flags, audit log viewer with filter and pagination, CMS-lite (bilingual banners shown on marketing and app shells, FAQs powering the landing page). Migrations 0031 to 0033.
- **9d Hardening, PWA, SEO, privacy:** nonce-based CSP in `proxy.ts` plus HSTS and other headers; Sentry (server/edge, lazy browser); server-side PostHog event pipeline with opt-out (all §16 events: triggers for 15, page-view RPC for `course_viewed`, `job_viewed`); hand-written service worker (offline page, asset cache, last-seen pages, push, cache wipe on sign-out); Lite mode (cookie or Save-Data) ; sitemap, robots, Open Graph images (home, course, job); axe-core Playwright audit (WCAG 2.2 AA) on public and signed-in pages; route error, not-found, global-error and loading states; data export (`/api/account/export`, 3/day) next to existing account deletion; Dependabot, weekly `pnpm audit`, gitleaks CI; SECURITY and RUNBOOK rewritten. Migrations 0034 to 0036. Decisions D-077 to D-085.
- Contrast fixes found by axe: destructive and brand text tokens darkened, inactive tab text, org switcher accessible name.

### Verification

- `pnpm typecheck`, `pnpm lint`, `pnpm i18n:check` (1622 keys), `pnpm test` (80 tests, 15 files), `pnpm build` green; `pnpm audit --prod` clean.
- `pnpm db:test`: 12 files pass (adds `notifications` 12, `messaging` 15, `admin` 17, `privacy` 6 assertions).
- Playwright (desktop and mobile) for notifications, messaging (two browsers, live delivery, read receipt, report, block), admin (suspend, reinstate, flag, banner, FAQ, audit) and a11y; earlier specs re-run.
- Lighthouse (production build, mobile preset, local): performance 80 to 81, accessibility 98 to 100, best practices 100, SEO 92 to 100 (canonical check is host-dependent). **Performance is below the 90 target** (see D-085): measured against local hardware with 4x CPU throttling; first-load JS 178 KB gzip vs 170 KB budget.

### Owner actions

1. Run the backup/restore drill on a scratch Supabase project (RUNBOOK table), enable PITR if on Pro.
2. Real credentials: Resend, VAPID keys, PostHog key and `ANALYTICS_SALT`, Sentry DSNs (and auth token for source maps), `CRON_SECRET`, payment provider keys.
3. Remove test OTP numbers and set Turnstile, SMS provider and `site_url` before launch.
4. Re-run Lighthouse against the deployed Vercel URL (CDN, brotli) and decide whether per-route message scoping is still needed.

## Phase 8 — Payments & monetisation — 2026-12-20

**Status:** complete in sandbox (real provider credentials and the `payments_live` switch are owner actions).

### Delivered

- Migrations `0021_payments`, `0022_payments_flag`, `0023_payout_separation`: `products` (Plus, job packs, featured slot, one product per priced course), `orders`, `payment_events` (unique per provider event), `subscriptions`, `org_job_credits`, double-entry `ledger_entries`, `payouts`; `create_order`, `fulfil_order`, `fail_order`, `my_earnings`, `request_payout`, `decide_payout`, `finance_summary`, `unbalanced_orders`, `set_payments_live`; `submit_job` now consumes job credits; featured jobs sort first; Plus lifts the AI limit to 300. RLS on every table; clients cannot write money tables or call fulfilment.
- `src/server/payments/`: provider interface, Notch Pay, CamPay and mock adapters, idempotent settle/sync/webhook/reconcile service, receipt PDF + email. Routes `/api/webhooks/[provider]` (signature verified, re-verified with the provider), `/api/cron/payments` (every 15 min), `/api/receipts/[id]`.
- UI: checkout (MTN MoMo / Orange Money / card, operator-aware phone validation), live order page (3 s polling for 2 min + Realtime, cancel, retry), `/orders`, `/plus`, `/studio/earnings` (ledger, payout request), `/org/[slug]/billing` (credits, packs, history), featured-job button, paid course "Buy" button, `/admin/payments` (KPIs, ledger balance check, reconcile, live switch), `/admin/payouts`.
- EN + FR strings (1445 keys). Decisions D-070 to D-076.

### Verification

`pnpm typecheck`, `pnpm lint`, `pnpm i18n:check`, `pnpm test` (66 passed, 12 files), `pnpm db:test` (8 files pass; `payments.test.sql` 37 assertions), `pnpm build` green. Playwright `payments.spec.ts` passes on desktop and mobile: paid course purchase to enrollment and PDF receipt, forged webhook rejected (401), duplicate webhook does not double-fulfil (one event row, three ledger rows, unchanged period end), cancelled and failed payments, reconciliation of a lost payment, job-pack credits, instructor payout request, finance approve and mark paid, ledger balanced.

### Owner actions

Create Notch Pay (and optionally CamPay) accounts, set `PAYMENT_PROVIDER`, keys and webhook secrets, register `/api/webhooks/notchpay` as the webhook URL, test with sandbox keys, check the CamPay adapter against its current docs (D-070), set `RESEND_API_KEY` for receipt emails, switch `payments_live` on in `/admin/payments`, and remove the test OTP numbers before launch.

## Phase 7 — AI Career Assistant — 2026-12-20

**Status:** complete (provider keys are owner actions; everything is verified with the mock model).

### Delivered

- Migrations `0018_ai`, `0019_ai_system_calls`, `0020_ai_chat_ids_match_summary`: `ai_conversations`, `ai_messages` (call log), `ai_usage_daily`, quota/budget RPCs, `cv_analyses`, `ai_interviews`, `embedding_queue` + triggers, `semantic_jobs/courses`, `jobs_by_ids`, vector part of `job_match`, `my_job_matches`, `ai_usage_summary`. RLS everywhere; clients cannot write the log or consume quota.
- `src/server/ai/`: provider abstraction (google, groq, openrouter, openai, mock), pricing, PII scrubbing, quota/budget guard, versioned prompts, Zod schemas, tools (searchJobs, getJobDetails, searchCourses, getMyPassport, computeSkillGap, buildLearningPath, draftCoverLetter, saveJob, estimateSalaryRange), CV extraction, embedding worker, deterministic skill gap + learning path, mock model.
- Streaming chat `/api/ai/chat` with tools and persisted conversations; pages `/assistant` (chat), `/assistant/cv` (+ result, apply to passport), `/assistant/path`, `/assistant/coach` (+ session), cover-letter drafting on the apply form, match explanations on job cards, `/admin/ai` usage and cost dashboard, `/api/cron/embeddings` + `vercel.json`.
- EN + FR strings (1310 keys). Decisions D-060 to D-068.
- Tests: pgTAP `ai.test.sql` (25 assertions); Vitest `ai.test.ts` (CV PDF and DOCX in FR and EN, PII, link grounding with an inventing model, pricing, embeddings); Playwright `assistant.spec.ts` (grounded chat incl. fake job, quota 429, CV PDF+DOCX to passport, embedding worker + semantic match, career path, coach, cover letter, admin usage) on desktop and mobile.

### Owner actions

Set `AI_PROVIDER` plus its API key (and optionally the model ids), `AI_MONTHLY_BUDGET_USD` and `CRON_SECRET` in Vercel; check the default model ids against the current list of the chosen provider.

## Phase 6 — JobLink & ATS — 2026-12-20

**Status:** complete.

### Delivered

- Migrations `0015_joblink`, `0016_job_risk_fix`, `0017_joblink_reads`: jobs (+skills, risk trigger, moderation RPCs, search/match RPCs, saved jobs, alerts + cron), applications (+reviews, events, interviews, bulk reject, ratings, notes), talent search/invites, reports, notifications and the `domain_events` outbox. RLS on every table; column grants hide `risk_score`, `risk_flags`, `embedding`.
- Seeker: `/jobs` search (filters, sorts, pagination, saved search alerts), `/jobs/saved`, `/jobs/alerts`, public `/j/[id]` (JobPosting JSON-LD, skill match, 1-tap apply with cover letter/CV/answers, report), `/applications` + timeline + ICS, `/notifications` with a bell in the shell.
- Employer: `/org/[slug]/jobs` (list, new, edit, status actions), ATS kanban with dnd-kit and a candidate drawer (passport, CV signed URL, answers, private notes and rating, timeline, interview scheduling, bulk reject with templates), suggested candidates, `/org/[slug]/talent` (verified orgs, opted-in candidates only).
- Admin: `/admin/jobs` moderation queue with risk flags, `/admin/reports`.
- EN + FR strings (1176 keys, parity checked). Decisions D-053 to D-059.
- Tests: pgTAP `jobs.test.sql` (42 assertions, including that candidates cannot see notes, ratings or other applicants); unit tests for search parsing and ICS; Playwright `jobs.spec.ts` covers post → publish → search → apply → ATS note + move → candidate sees status but not the note (desktop and mobile).

### Verification

`pnpm typecheck`, `pnpm lint`, `pnpm i18n:check`, `pnpm test` (35 passed), `pnpm db:test` (6 files pass), `pnpm build` all green. Playwright result is recorded below.

### Known gaps

Email/ICS e-mail delivery and alert digests wait for Phase 9 (D-055). Vector matching waits for Phase 7 (D-057).

## Phase 5 — Skill Academy — 2026-12-20

**Status:** complete (R2 large-media upload deferred, see D-051).

### Delivered

- **DB** (0011-0014): `courses`, `course_skills`, `course_modules`, `lessons`, `quizzes`, `quiz_questions` (no answers), `quiz_answer_keys` (staff only), `quiz_attempts`, `assignments`, `submissions`, `cohorts`, `cohort_members`, `cohort_invites`, `enrollments`, `lesson_progress`, `course_reviews`, `feature_flags`; RPCs for catalog search (FTS), enrolment, lesson completion, quiz grading (security definer), assignment grading, review workflow, analytics, cohort progress; `course-media` (50 MB) and `submissions` (10 MB) private buckets. pgTAP: 32 assertions (anon/learner/instructor/moderator, answer keys hidden, enrolment gate, review workflow, INSERT…RETURNING regression).
- **Catalogue** `/courses` (filters, FTS, pagination) and public course page `/courses/[slug]` (Course JSON-LD, outline with previews, reviews).
- **Learner**: `/learn` list, lesson player (video/audio/text/PDF/quiz/assignment, resume position, playback speed, Lite mode with audio-only + click-to-load video + save-data suggestion), quiz player (shuffle, attempts, explanations), assignment submit with optional file, progress, certificate on completion (signed credential, course skills added to the passport with source `course`).
- **Instructor studio** `/studio`: create, details, skills, drag-and-drop (pointer + keyboard + up/down buttons) modules/lessons, lesson editors per type, media upload (magic-byte sniffed), quiz editor, assignment settings, submit for review/archive/delete, learner analytics with drop-off chart, submissions grading.
- **Admin** `/admin/courses` review queue (approve/reject with notes, audited). **Cohorts** `/org/[slug]/cohorts` (create, CSV/paste invites with personal links, progress dashboard) and `/cohort-invite/[token]`.
- EN + FR strings (810 keys).

### Verification

- typecheck, lint, i18n parity (810 keys), unit tests (32), pgTAP (5 files), build: pass.
- Playwright desktop + mobile (42 tests): full learn flow — instructor builds course in the UI, moderator approves, learner enrols, completes a text lesson, fails then passes a quiz, certificate verifies at `/verify/CODE`, passport shows the course skill; the player HTML contains no answer keys.

### Open items

Large-media (>50 MB) upload via R2 needs credentials (D-051). Paid courses stay unpublishable until Phase 8 flips `payments_live`. Cohort invite delivery by email/SMS lands with notifications (Phase 9); links are shown to the organiser meanwhile.

## Phase 4 — Skill Passport — 2026-12-20

**Status:** complete.

### Delivered

- **DB** (0009-0010): `experiences`, `educations`, `portfolio_items`, `endorsements` (+ `endorse_skill` RPC with anti-abuse limits), `credentials` (server-signed; users cannot mint), `verify_credential`, `revoke_credential`, `get_public_profile`, handle guard, `avatars` + `portfolio-media` buckets. pgTAP: 29 new assertions (anon blocked, owner/other/admin, privacy omissions, tamper-proof status).
- **Passport editor** `/passport`: public address + privacy per section, avatar, skills with level and trust badges, experience, education, portfolio (photo/PDF uploads), credentials wallet, share buttons, CV export (ATS-friendly PDF, FR/EN, react-pdf).
- **Public profile** `/u/[handle]` (opt-in, per-section visibility, Person JSON-LD, endorse button, share).
- **Credentials**: Ed25519 signing (`src/lib/credentials.ts`), VC-shaped payload, `/verify/[code]` with QR + LinkedIn link, `/.well-known/carrera-keys`, org attestation issue/revoke UI (`/org/[slug]/credentials`).
- EN + FR strings (528 keys).

### Verification

- typecheck, lint, i18n parity, unit tests (incl. credential sign/verify/tamper, 7 tests), pgTAP (4 files), build: pass.
- Playwright desktop + mobile: passport flow (privacy, endorsement, CV PDF %PDF-, genuine credential valid, tampered payload fails, unknown code), plus all earlier specs.
- Lighthouse (public profile, mobile, prod build): a11y 100 / BP 100 / SEO 100 / perf 89-90 (see D-046).

### Open items

Single-key verification only (D-041). CV parsing is Phase 7.

## Phase 3 — Onboarding, organizations & skills — 2026-12-20

**Status:** complete; awaiting review. Applied to the linked Supabase project (treated as staging).

### Delivered

- **DB** (migrations 0005-0008): `audit_logs`, `organizations`, `organization_members`, `organization_invites`, `verification_requests`, `skill_categories`, `skills` (499 seeded, EN/FR), `user_skills`, `documents`, profile `goals`/`onboarding_step`/completeness; RLS on every table; private buckets `verification-docs` and `documents`; RPCs for create/accept/review and `org_roster`.
- **Onboarding wizard** (`/onboarding`): language, personas, location (Cameroon regions/cities), skills autocomplete, goals, CV upload; progress bar, skippable, resumable, profile completeness with next-best actions on `/settings`.
- **Organizations**: create (company/institution), dashboard, members + roles, invite links (email/phone), org settings, verification request upload, org context switcher (sidebar + mobile header), invite acceptance page.
- **Admin**: `/admin/orgs` verification queue (signed document links, approve, reject with notes) writing to the audit log.
- EN + FR strings for everything (370 keys, parity checked); `bio` added to the profile form.

### Verification (local, Windows)

- `pnpm typecheck`, `pnpm lint`, `pnpm i18n:check`: pass
- `pnpm test`: 7 files, 22 tests passed
- `pnpm db:test` (pgTAP against staging, rolled back): identity 34, organizations 60, skills/onboarding 23 assertions, all pass
- `pnpm build`: success (new routes: onboarding, invite/[token], org/new, org/[slug]{,/members,/settings}, admin, admin/orgs)
- Playwright desktop 19/19 and mobile (organizations 3/3, rest green): onboarding completes well under 3 min (about 25-35 s scripted), org create -> phone invite -> accept by a second user -> member blocked from settings -> admin approves -> owner sees Verified, non-staff cannot see the console.

### DoD check

- New user completes onboarding in < 3 minutes: covered by e2e. OK
- Org created, member invited and accepted: e2e. OK
- Admin verifies org: e2e (+ audit log row in pgTAP). OK
- All RLS tests pass: OK

### Fixed along the way

- Fixed-bottom mobile nav could cover focused controls: added `scroll-padding-bottom`.
- `updateOrganization` re-validated already-transformed form values; the client now sends raw values.

### Open items

1. ESCO URIs are not populated (D-034).
2. Invite delivery by email/SMS is Phase 9 (D-036); links are copied manually.
3. Org logo upload UI deferred (D-039).
4. Carried over: run `pnpm seed:admin` with your own `ADMIN_EMAIL`; Google OAuth client; email magic-link smoke test; real Turnstile keys/SMS provider/SMTP; remove test OTP numbers before launch; JS/LCP budget gaps (D-017).

## Phase 2 — Database foundation & auth — 2026-12-20

**Status:** complete on staging; awaiting review. See DECISIONS D-020…D-032.

### Delivered

- Migrations 0001 extensions, 0002 enums, 0003 identity (profiles, user_personas, platform_roles, consents, RLS, column grants, handle_new_user trigger, account deletion/restore/purge + cron), 0004 phone E.164. Applied to staging with `supabase db push`.
- pgTAP: 34 assertions (anon blocked, owner allowed, other user blocked, admin/moderator rules, trigger, deletion, purge).
- Types generated (`src/types/database.types.ts`).
- Auth: phone OTP (+237 default, libphonenumber-js), email magic link, Google (flag-gated), Turnstile on all auth forms, Send-SMS hook Edge Function (console + android_gateway adapters, deployed), `/auth/callback`, `proxy.ts` session refresh + route guards, server guards (`requireUser`, `requirePlatformRole`), sign-in / verify pages, sign-out, settings (profile basics, language, delete/restore account).
- `pnpm seed:admin` (verified: idempotent, then cleaned up).
- CI: `db.yml` (local Supabase + pgTAP + types diff; needs Docker on the runner, not run yet).

### Verification

`pnpm typecheck && pnpm lint && pnpm i18n:check && pnpm test && pnpm db:test && pnpm build && pnpm test:e2e` → exit 0: Vitest 6 files / 17 tests; pgTAP 34/34 on staging (rolled back); Playwright 32 passed (mobile + desktop), including phone-OTP sign-in → settings edit → language switch → sign-out and route-guard redirects.

### Open items (owner)

1. ADMIN_EMAIL: run `pnpm seed:admin` with your admin email.
2. Google OAuth client id/secret → Supabase Auth, then `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`.
3. Manual smoke test of the email magic link (D-032).
4. Real Turnstile keys, SMS provider, SMTP and `site_url` before any real users (D-024, D-025).

## Phase 1 — Design system & app shell — 2026-12-20

**Status:** complete locally; awaiting review.

### Delivered

- Tokens (navy/teal/gold, semantic light + dark, radii, fonts via next/font) in `globals.css`; shadcn (Radix) components restyled through tokens: button, input, label, badge, card, avatar, tabs, dialog, sheet, dropdown-menu, skeleton, separator, sonner, progress.
- Brand components: Logo, TrustBadge, VerifiedBadge, MatchScore, ProgressRing, EmptyState, StatCard, Pattern.
- Layouts: marketing (header, footer, language switcher, theme toggle, no-JS mobile menu), app shell (bottom nav + sidebar), admin shell.
- `/[locale]/design` (dev only; 404 in production build, verified).
- Home page (hero, 4 pillars, how it works, employers, institutions, FAQ, CTA), EN + FR. Testimonials omitted (D-018).
- PWA manifest + generated icons (192/512/maskable, apple, favicon). Service worker is Phase 9.

### Verification

- `pnpm typecheck && pnpm lint && pnpm i18n:check && pnpm test && pnpm build`: see result below.
- Playwright (mobile + desktop): home in fr/en (hero, pillars, FAQ, no horizontal overflow, language + theme switch), manifest, design page, locale detection.
- Lighthouse mobile (prod build): perf 92 / a11y 100 / BP 100 / SEO 100 on /fr and /en.
- Visual check at 360px and 1280px in light and dark.

### Known gaps

See D-017: JS 171.5 KB vs 170 KB budget, LCP ≈ 3.3 s vs 2.5 s. CI on GitHub still unverified (Phase 0 open item).

## Phase 0 — Project bootstrap & guardrails — 2026-12-20

**Status:** complete locally. Two DoD items need the owner (see "Open items").

### Delivered

- Next.js 16.5.3 (App Router, TS strict, Turbopack), React 19, Tailwind v4, shadcn/ui (Radix, `radix-nova`), next-intl (`fr` default, `en`, `proxy.ts`), Prettier, ESLint flat config, Vitest (+ coverage), Playwright (mobile + desktop), Husky + lint-staged + commitlint.
- `CLAUDE.md`, `AGENTS.md` (identical), `.cursor/rules/carrera.mdc` from Section 2.
- `docs/` — MASTER_SPEC, PROGRESS, DECISIONS, RUNBOOK, SECURITY.
- `src/lib/env.ts` (Zod env) + `src/server/env.ts` (server-only) + `.env.example`; `src/lib/result.ts` (`ActionResult`).
- Supabase CLI initialised (`supabase/config.toml`, empty `migrations/`, `tests/`, `functions/`). No migrations yet (Phase 2).
- Scripts: dev, build, typecheck, lint, test, test:e2e, i18n:check, db:start, db:reset, db:push, db:types, db:test.
- `.github/workflows/ci.yml`: install, typecheck, lint, i18n parity, unit tests + coverage, build.
- Bootstrap route `/[locale]` shows brand + slogan only (D-007).

### Verification (local, Windows, Node 22.14, pnpm 11.5)

`pnpm typecheck && pnpm lint && pnpm i18n:check && pnpm test && pnpm build` → exit 0

- Vitest: 3 files, 6 tests passed
- i18n parity: 4 keys in both locales
- Build: success; routes `/fr`, `/en`; Proxy active
- Playwright (mobile + desktop): 6 passed
- `pnpm dev`: `/` → 307 `/fr`; `/en`, `/fr` render 200 with correct slogan

### Open items (owner)

1. **GitHub**: `gh` is not installed and there is no remote. Create the repo, `git remote add origin ...`, push, and confirm CI is green (DoD: "CI green on GitHub").
2. **Docker** is not installed; `pnpm db:*` scripts need it locally, otherwise link the staging Supabase project in Phase 2 (D-008).
3. Supabase staging/prod projects and keys are needed before Phase 2.
