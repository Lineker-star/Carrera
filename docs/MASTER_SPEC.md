# CARRERA — Master Build Specification v2.0

### For Claude Code and Cursor · Supabase · GitHub · Vercel

> **Learn. Prove. Work. Grow.**
> Africa's career operating system: learn skills, prove them with verifiable credentials, get hired or get clients, and grow a business.

**Owner:** Mega J Technologies · **Pilot market:** Cameroon (FR/EN) · **Spec version:** 2.0 (December 2026)

---

## HOW TO USE THIS FILE (read first, agent)

1. Save this file in the repo root as `docs/MASTER_SPEC.md`.
2. In **Phase 0**, create `CLAUDE.md` and `AGENTS.md` (identical content) plus `.cursor/rules/carrera.mdc` from **Section 2 (Agent Rules)**. Both Claude Code and Cursor read these on every session.
3. Build **one phase at a time** (Section 14). Do not start a phase until the previous phase's _Definition of Done_ passes.
4. At the end of every phase: run the verification commands, update `docs/PROGRESS.md`, commit, push, and stop for human review.
5. If something in this spec is technically wrong for the current library version, **check the official docs, follow the docs, and record the deviation in `docs/DECISIONS.md`**. Do not silently invent APIs.

---

## 1. WHAT CHANGED FROM v1 (and why)

| #   | v1 spec                                                | v2 decision                                                                                                                         | Reason                                                                                                                                             |
| --- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Prisma + NextAuth + tRPC on top of a separate Postgres | **Supabase-native**: Supabase Auth + Postgres + Row Level Security + Storage + Realtime + Edge Functions                            | One platform, free tier, security enforced in the database. Prisma/NextAuth bypass RLS and duplicate what Supabase already gives.                  |
| 2   | tRPC for type-safe APIs                                | **Server Components + Server Actions + typed Supabase client** (generated types) + Zod; Route Handlers only for webhooks/public API | Less boilerplate, fully typed, works natively with Next.js App Router.                                                                             |
| 3   | One `Role` enum per user                               | **Multi-persona users + organization memberships**                                                                                  | A person can be learner AND job seeker AND mentor. Employers and institutions are _organizations_ with members (owner/admin/recruiter/instructor). |
| 4   | "Blockchain-ready credentials"                         | **Signed Verifiable Credentials** (W3C VC / Open Badges 3.0-shaped JSON, Ed25519 signature) + public QR verification page           | Real verifiability today, zero gas fees, works offline as PDF+QR. Blockchain anchoring can be added later without data changes.                    |
| 5   | Algolia/Meilisearch                                    | **Postgres full-text search + pg_trgm + pgvector**                                                                                  | Free, no sync jobs, supports semantic job matching.                                                                                                |
| 6   | Socket.io / Pusher                                     | **Supabase Realtime** (broadcast + postgres_changes + presence)                                                                     | Already included.                                                                                                                                  |
| 7   | OpenAI only                                            | **Vercel AI SDK, provider-agnostic** (Gemini / Groq / OpenRouter / OpenAI via env) with per-user quotas                             | Free tiers in dev, swap providers without code changes, cost control.                                                                              |
| 8   | Stripe/Paystack/Flutterwave                            | **Payment provider abstraction**; Cameroon first: **Notch Pay** (MTN MoMo, Orange Money, card) with **CamPay** as fallback          | Mobile Money is the primary payment method in the pilot market.                                                                                    |
| 9   | Email/password + OAuth                                 | **Phone OTP (SMS/WhatsApp) + email magic link + Google OAuth**                                                                      | Many users have a phone number but rarely use email.                                                                                               |
| 10  | Desktop-like web app                                   | **PWA, offline-tolerant, data-light** (lite mode, cached lessons, compressed images, audio-only lessons)                            | Expensive and unreliable mobile data.                                                                                                              |
| 11  | No trust & safety                                      | **Employer verification, job-scam detection, report/flag flows, "never pay to apply" policy**                                       | Fake job ads are a major problem in the region; trust is the product.                                                                              |
| 12  | 16 weeks for everything                                | **MVP = Foundation + Passport + Academy + JobLink + AI Assistant lite + Payments**; Network & Entrepreneur Hub after launch         | v1 scope is 2–3x what fits in 16 weeks.                                                                                                            |
| 13  | "60% MAU/DAU" retention                                | **DAU/MAU stickiness 20–25%**, plus W4 retention                                                                                    | The v1 ratio was inverted and unrealistic.                                                                                                         |
| 14  | No testing strategy                                    | **Vitest + Playwright + pgTAP RLS tests + GitHub Actions CI**                                                                       | Prevents regressions and security holes.                                                                                                           |
| 15  | No data/privacy specifics                              | **Cameroon personal-data law + GDPR/NDPR patterns**: consent log, export, delete, minimal PII                                       | Legal and trust requirement.                                                                                                                       |
| 16  | Skill taxonomy undefined                               | **ESCO-based skills taxonomy** (multilingual EN/FR) + local custom skills                                                           | Standard, free, already translated.                                                                                                                |

---

## 2. AGENT RULES (copy into `CLAUDE.md`, `AGENTS.md`, `.cursor/rules/carrera.mdc`)

```markdown
# CARRERA — Agent Rules

## Prime directives

1. NEVER ship stubs. No placeholder pages, no "TODO: implement", no fake data in production paths,
   no buttons that do nothing. If a feature is out of scope for the current phase, do not create its route.
2. Every feature is end-to-end: database migration → RLS policies → server logic → UI → i18n strings (EN+FR) → tests.
3. Verify before claiming done. Run: `pnpm typecheck && pnpm lint && pnpm test && pnpm build`.
   For DB changes also run `pnpm db:test` (pgTAP). Paste the result summary into docs/PROGRESS.md.
4. Work one phase at a time. Commit at each sub-step with Conventional Commits (feat:, fix:, chore:, db:).
5. Read docs/MASTER_SPEC.md and docs/DECISIONS.md before starting work. Record any deviation in DECISIONS.md.
6. When unsure of a library API, read the official docs for the installed version. Do not guess.

## Stack (do not substitute without a DECISIONS.md entry)

Next.js 16 (App Router, TypeScript strict, Turbopack) · React 19 · Tailwind CSS v4 · shadcn/ui (Radix) ·
Supabase (Postgres, Auth, Storage, Realtime, Edge Functions, pg_cron, pgvector) · @supabase/ssr ·
next-intl · Zod · React Hook Form · TanStack Query (client-side server state only) · Zustand (UI state only) ·
Vercel AI SDK · Resend + React Email · Sentry · PostHog · Vitest · Playwright · pnpm.

## Code rules

- Server Components by default. "use client" only when interactivity is needed.
- Data access lives in `src/server/**` (queries, actions). Components never call Supabase directly
  except the browser client for Realtime subscriptions and uploads.
- All Server Actions: validate input with Zod, check auth, return a typed `ActionResult<T>`
  ({ ok: true, data } | { ok: false, error: { code, message } }). Never throw raw errors to the client.
- Never use the service-role key in code that can run in the browser. Service role only in
  `src/server/admin/**`, Edge Functions and webhooks.
- Every table has RLS enabled with explicit policies. No table is created without policies in the same migration.
- All user-facing text goes through next-intl (`messages/en.json`, `messages/fr.json`). No hard-coded strings.
- Money is stored as integer minor units (`amount_minor bigint`) + `currency char(3)`. XAF has 0 decimals.
- Dates stored as `timestamptz`; displayed with locale-aware formatting (Africa/Douala default).
- Accessibility: WCAG 2.2 AA. Every interactive element keyboard reachable, labelled, visible focus ring.
- Performance budget per page (mobile, 3G Fast): LCP < 2.5s, JS < 170KB gzipped on first load, images via next/image.
- Use semantic design tokens (bg-surface, text-muted, etc.), never raw hex in components.

## Environment

- Package manager: pnpm. Node LTS.
- Developer machine is Windows (PowerShell). Scripts must be cross-platform (use `cross-env`, no bash-only syntax in package.json).
- If Docker is not available, do NOT skip migrations: link the Supabase CLI to the remote **staging** project
  and run `supabase db push`. Never push untested migrations to production.

## Definition of Done (every task)

- [ ] Migration + RLS + pgTAP test (if DB changed)
- [ ] Types regenerated (`pnpm db:types`)
- [ ] UI complete on mobile (360px) and desktop (1280px), light + dark
- [ ] EN + FR strings
- [ ] Loading, empty and error states
- [ ] Unit/integration tests; Playwright test for critical flows
- [ ] typecheck, lint, test, build all green
- [ ] docs/PROGRESS.md updated
```

---

## 3. PRODUCT DEFINITION

### 3.1 Personas (a user can hold several)

| Persona                         | Core jobs-to-be-done                                                                                                  |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| **Learner / Student**           | Find affordable, relevant courses in FR/EN; learn on a phone with little data; earn certificates that employers trust |
| **Job Seeker / Graduate**       | Build a credible profile fast; find real (non-scam) jobs, internships, apprenticeships; get feedback                  |
| **Skilled Worker / Freelancer** | Get gigs (plumber, electrician, designer, developer); collect reviews; get paid via MoMo                              |
| **Mentor**                      | Give time to mentees; build reputation                                                                                |
| **Entrepreneur**                | Find resources, funding calls, co-founders, service providers                                                         |

### 3.2 Organizations (users act on behalf of them)

| Org type                                              | Member roles             | Capabilities                                                        |
| ----------------------------------------------------- | ------------------------ | ------------------------------------------------------------------- |
| **Company** (employer)                                | owner, admin, recruiter  | Post jobs, ATS pipeline, talent search, verify skills, company page |
| **Institution** (school, university, training centre) | owner, admin, instructor | Publish courses, cohorts, issue/verify credentials, analytics       |
| **Startup**                                           | owner, member            | Startup profile, showcase, team building                            |
| **NGO / Programme**                                   | owner, admin             | Sponsored cohorts, scholarships, impact reporting                   |

### 3.3 Platform roles

`admin`, `moderator`, `support`, `finance` — granted only by an admin, stored in `platform_roles`.

### 3.4 The core loop (what makes Carrera different)

```
Learn (course / assessment) ──► Prove (verified skill + signed credential in Skill Passport)
        ▲                                         │
        │                                         ▼
Grow (skill-gap plan from AI) ◄── Work (AI match to jobs/gigs, apply in 1 tap)
```

Every module feeds the **Skill Passport**. Every job lists **skills**. The AI connects the two.

---

## 4. MODULES — SCOPE BY RELEASE

### Release MVP (Phases 0–9) — target ~16 weeks

**A. Identity & Onboarding**

- Sign up/in: phone OTP, email magic link, Google. Cloudflare Turnstile on all auth forms.
- Onboarding wizard (≤ 3 minutes): language → personas → location (country/city) → top skills (autocomplete) → goals → optional CV upload (AI parses it into profile).
- Profile completeness meter with next-best-action.

**B. Skill Passport**

- Public profile at `/u/{handle}` (privacy controls per section).
- Skills with level (1–5) and **evidence source**: self-declared · course completion · assessment passed · peer endorsement · employer/institution verified. Display a trust badge per source.
- Portfolio items (projects, links, images, PDFs), experience, education.
- Credentials wallet: signed certificates; each has a public verification URL `/verify/{code}` + QR code.
- Export: PDF CV (ATS-friendly template, FR/EN), share link, WhatsApp share, "Add to LinkedIn" certification link.

**C. Skill Academy**

- Catalog: categories, level, language, price (free/paid), duration, data size indicator ("~45 MB").
- Course structure: course → modules → lessons (video, text, PDF, audio, quiz, assignment).
- Player: resume where you left off, playback speed, **Lite mode** (audio-only/low-res), downloadable resources, mark complete.
- Quizzes (auto-graded, randomized question bank, attempts limit) and assignments (instructor/peer graded with rubric).
- Progress tracking, completion → certificate issued automatically → skills added to Passport with `source=course`.
- Reviews and ratings (only from enrolled learners).
- Instructor studio: course builder (drag-and-drop ordering), pricing, publish workflow (draft → review → published), learner list, analytics (enrollments, completion, drop-off lesson), earnings.
- Institution tools (MVP-lite): cohorts (group enrollment with dates), bulk invite by CSV, cohort progress dashboard.

**D. JobLink**

- Opportunity types: full-time, part-time, internship, apprenticeship, contract, freelance gig, volunteer.
- Job posting by verified organizations; new orgs' jobs go to moderation queue first.
- Search: keyword (FTS, FR+EN), city/region, remote/hybrid/on-site, type, salary range (XAF), skills, posted date, "verified employer only".
- Match score per job (0–100) with explanation ("You have 4/6 required skills; missing: Excel advanced, SQL").
- 1-tap apply with Passport; optional cover letter (AI-assisted); screening questions.
- Saved jobs, saved searches + alerts (email/push/WhatsApp-ready digest).
- Employer ATS: kanban pipeline (Applied → Screening → Interview → Offer → Hired / Rejected), notes, ratings, bulk actions, interview scheduling, message candidate, templated rejection emails.
- Talent search for employers (only users who opted into "open to work"; respects privacy).
- **Trust & safety**: verified employer badge, scam-signal checks (requests for payment, personal email domains, WhatsApp-only contact, too-good salary), "report job" button, policy: _jobs may never charge applicants_.

**E. AI Career Assistant (lite)**

- Chat assistant with tools (function calling): search jobs, search courses, read my passport, compute skill gap, draft cover letter.
- CV analysis: upload PDF/DOCX → structured feedback + score + rewrite suggestions (FR/EN).
- Skill-gap analysis for a target job or role → learning path (courses on the platform).
- Interview practice: role-specific questions, user answers (text), AI feedback with rubric.
- Daily quota per user (e.g. 30 messages free; more with premium). All AI calls logged (tokens, cost, latency).

**F. Payments (MVP)**

- Course purchases, premium subscription (Carrera Plus), employer job-post packs.
- Mobile Money (MTN, Orange) + card through provider abstraction. Webhooks with signature check + idempotency.
- Instructor earnings ledger, monthly payout request (manual approval by finance role in MVP).

**G. Notifications & Messaging**

- In-app notification centre (Realtime), email (Resend), web push (PWA).
- 1:1 messaging between employer ↔ candidate and mentor ↔ mentee (Realtime), with block/report.
- Notification preferences per channel and category.

**H. Admin Console**

- Dashboard KPIs, user management (search, suspend, grant platform roles), organization verification queue, job moderation queue, course review queue, reports queue, payments & payouts, AI usage & costs, feature flags (PostHog), audit log viewer, content (CMS-lite for homepage banners, FAQs).

### Release 2 (post-launch)

- **Workforce Network**: connections, follows, feed (posts, articles), groups/communities, events (online/offline, RSVPs), Q&A.
- **Mentorship**: mentor profiles, matching, session booking.
- **Gigs marketplace** for skilled workers: service listings, quotes, escrow-style milestone payments, reviews.

### Release 3

- **Entrepreneur Hub**: resource library (templates, guides FR/EN), funding opportunities database (grants, competitions, investors), startup showcase, co-founder finder, investor intro requests.
- **Native mobile app** (Expo/React Native sharing the Supabase backend) if PWA metrics justify it.
- USSD/SMS job alerts, WhatsApp bot (WhatsApp Cloud API) for job search and alerts.
- Additional locales: pt, ar (RTL), sw, ha, yo, ig, wo.

---

## 5. TECH STACK (free-tier first)

| Layer            | Choice                                                                                                                                               | Free tier notes                                                                                                                 |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Framework        | **Next.js 16** App Router, TypeScript strict, Turbopack, React Compiler                                                                              | —                                                                                                                               |
| UI               | **Tailwind CSS v4**, **shadcn/ui** (Radix primitives), lucide-react icons, Motion (framer-motion) for animation                                      | —                                                                                                                               |
| Forms/validation | React Hook Form + Zod (shared schemas client/server)                                                                                                 | —                                                                                                                               |
| State            | Server Components for reads; TanStack Query only for client-polled/infinite lists; Zustand for UI state                                              | —                                                                                                                               |
| i18n             | **next-intl** with `[locale]` routing (`en`, `fr`)                                                                                                   | —                                                                                                                               |
| Backend          | **Supabase**: Postgres 15+, Auth, Storage, Realtime, Edge Functions (Deno), pg_cron, pg_net, pgvector, pg_trgm                                       | 2 active free projects (use: staging + production); free projects pause after ~1 week of inactivity                             |
| Auth extras      | Cloudflare **Turnstile** (CAPTCHA), Supabase Send-SMS hook → SMS provider                                                                            | Turnstile is free                                                                                                               |
| Files            | Supabase Storage (avatars, docs, small media) + **Cloudflare R2** for large video/audio (zero egress fees)                                           | R2 has a free allowance                                                                                                         |
| Video            | MVP: Cloudflare R2 + HLS/MP4 with multiple renditions, or YouTube/Vimeo unlisted embed for instructors who prefer it. Later: Cloudflare Stream / Mux | —                                                                                                                               |
| AI               | **Vercel AI SDK**; providers via env: Google Gemini (dev free tier), Groq, OpenRouter, OpenAI. Embeddings into pgvector                              | Use free tiers for dev, budget alarms for prod                                                                                  |
| Email            | **Resend** + React Email templates                                                                                                                   | Free tier for low volume                                                                                                        |
| SMS/OTP          | Pluggable: Android SMS gateway (pilot), then operator API / Twilio / Africa's Talking                                                                | —                                                                                                                               |
| Payments         | **Notch Pay** (MTN MoMo, Orange Money, card) primary; **CamPay** fallback; Stripe/Paystack/Flutterwave later per country                             | Pay per transaction                                                                                                             |
| Background jobs  | Supabase **pg_cron** + Edge Functions; queue table pattern (Section 9.6)                                                                             | —                                                                                                                               |
| Rate limiting    | Postgres-based token bucket (MVP) or **Upstash Redis** (free tier)                                                                                   | —                                                                                                                               |
| Analytics        | **PostHog** (product analytics, funnels, feature flags, session replay) + Vercel Analytics/Speed Insights                                            | Free tiers                                                                                                                      |
| Errors           | **Sentry** (Next.js SDK)                                                                                                                             | Free developer tier                                                                                                             |
| Uptime           | **Better Stack** or UptimeRobot (also keeps the Supabase project active)                                                                             | Free tiers                                                                                                                      |
| CI/CD            | **GitHub Actions** + Vercel Git integration (preview per PR)                                                                                         | —                                                                                                                               |
| Testing          | Vitest + Testing Library, Playwright, pgTAP via `supabase test db`                                                                                   | —                                                                                                                               |
| Hosting          | **Vercel**                                                                                                                                           | **Hobby plan is for non-commercial use only** → move to Pro before charging users, or deploy to Cloudflare Workers via OpenNext |
| Dev tools        | Claude Code, Cursor, Supabase MCP server, GitHub MCP, Context7 MCP (live library docs), Playwright MCP                                               | —                                                                                                                               |

**Cost plan:** build and pilot at $0. Before public paid launch: Vercel Pro + Supabase Pro (daily backups, no pausing). Track in `docs/DECISIONS.md`.

---

## 6. ARCHITECTURE

```
                 ┌──────────────────────────────────────────────────────────┐
 Browser / PWA ─►│ Vercel Edge/CDN                                          │
 (Service Worker │  Next.js 16 App                                          │
  offline cache) │   ├─ proxy.ts (locale, session refresh, route guards)    │
                 │   ├─ Server Components  ──► src/server/queries/*         │
                 │   ├─ Server Actions     ──► src/server/actions/*  (Zod)  │
                 │   ├─ Route Handlers: /api/webhooks/*, /api/ai/*, /api/v1/*│
                 │   └─ AI SDK (streaming) ──► provider (Gemini/Groq/...)    │
                 └───────────────┬──────────────────────────────────────────┘
                                 │  @supabase/ssr (user JWT → RLS enforced)
                 ┌───────────────▼──────────────────────────────────────────┐
                 │ Supabase                                                 │
                 │  Postgres + RLS · pgvector · pg_trgm · FTS · pg_cron     │
                 │  Auth (phone OTP, magic link, Google) + hooks            │
                 │  Storage (avatars, cv, certificates, course-files)       │
                 │  Realtime (notifications, messages, presence)            │
                 │  Edge Functions: payments-webhook, send-sms, job-alerts, │
                 │     embed-worker, credential-sign, email-dispatch        │
                 └───────────────┬──────────────────────────────────────────┘
                                 │
        Notch Pay / CamPay · Resend · SMS gateway · Cloudflare R2 · Sentry · PostHog
```

**Key principles**

- **Security in the database**: RLS is the source of truth for authorization. Server code adds checks, never replaces them.
- **Modular monolith**: one Next.js app, feature folders with clear boundaries; extract services later only if needed.
- **Event log**: important domain events (`application.created`, `course.completed`, `credential.issued`) are inserted into `domain_events`; Edge Functions/cron consume them (notifications, embeddings, alerts, analytics).
- **Idempotency** on every webhook and payment action.

---

## 7. REPOSITORY STRUCTURE

```
carrera/
├─ .github/workflows/        ci.yml, db-migrate.yml, e2e.yml
├─ .cursor/rules/carrera.mdc
├─ CLAUDE.md  AGENTS.md
├─ docs/  MASTER_SPEC.md  PROGRESS.md  DECISIONS.md  RUNBOOK.md  SECURITY.md
├─ messages/  en.json  fr.json
├─ public/  icons/, manifest.webmanifest, og/
├─ supabase/
│  ├─ config.toml
│  ├─ migrations/            0001_extensions.sql ... (timestamped)
│  ├─ seed.sql               (dev only: skills taxonomy, demo orgs, demo courses)
│  ├─ tests/                 *.test.sql  (pgTAP: RLS + functions)
│  └─ functions/             payments-webhook/, send-sms/, job-alerts/, embed-worker/, credential-sign/
├─ src/
│  ├─ app/
│  │  ├─ [locale]/
│  │  │  ├─ (marketing)/     page.tsx, about, pricing, for-employers, for-institutions, legal/*
│  │  │  ├─ (auth)/          sign-in, verify, onboarding
│  │  │  ├─ (app)/           dashboard, passport, learn, jobs, applications, messages, assistant, settings, notifications
│  │  │  ├─ (org)/org/[slug]/ dashboard, jobs, ats, talent, courses, cohorts, members, billing, settings
│  │  │  ├─ (admin)/admin/   overview, users, orgs, jobs, courses, reports, payments, ai, audit, flags
│  │  │  ├─ u/[handle]/      public passport
│  │  │  ├─ c/[slug]/        public course page
│  │  │  ├─ j/[id]/          public job page (JobPosting JSON-LD)
│  │  │  └─ verify/[code]/   public credential verification
│  │  ├─ api/  webhooks/[provider]/route.ts, ai/chat/route.ts, v1/...
│  │  ├─ sitemap.ts  robots.ts  manifest.ts
│  ├─ components/  ui/ (shadcn), layout/, forms/, data/ (tables, kanban), brand/
│  ├─ features/    passport/, academy/, jobs/, ats/, assistant/, payments/, messaging/, notifications/, admin/, onboarding/
│  │               (each: components/, hooks/, schemas.ts, types.ts)
│  ├─ server/
│  │  ├─ supabase/   server.ts, browser.ts, admin.ts (service role, server-only)
│  │  ├─ queries/    *.ts  (read)
│  │  ├─ actions/    *.ts  (write, "use server")
│  │  ├─ ai/         provider.ts, tools/, prompts/, quota.ts
│  │  ├─ payments/   provider.ts (interface), notchpay.ts, campay.ts
│  │  ├─ credentials/ sign.ts, verify.ts
│  │  └─ email/      templates/*.tsx, send.ts
│  ├─ lib/          utils.ts, money.ts, dates.ts, rate-limit.ts, result.ts, env.ts (Zod-validated env)
│  ├─ i18n/         routing.ts, request.ts
│  ├─ types/        database.types.ts (generated)
│  └─ proxy.ts      (Next.js 16 request proxy, formerly middleware)
├─ tests/  unit/, e2e/
├─ .env.example
└─ package.json
```

---

## 8. DESIGN SYSTEM

### 8.1 Brand

- **Name:** Carrera · **Slogan:** Learn. Prove. Work. Grow. (FR: _Apprendre. Prouver. Travailler. Grandir._)
- **Personality:** trustworthy, ambitious, warm, African-modern (not cliché).

### 8.2 Color tokens (Tailwind v4 `@theme` in `globals.css`)

```css
@theme {
  /* Navy — trust */
  --color-navy-50: #eef3f9;
  --color-navy-100: #d5e1ef;
  --color-navy-200: #a9c1dd;
  --color-navy-300: #7298c3;
  --color-navy-400: #3f6fa3;
  --color-navy-500: #25507a;
  --color-navy-600: #1a3c5e;
  --color-navy-700: #112d4e;
  --color-navy-800: #0b1d3a;
  --color-navy-900: #071327;
  /* Teal — growth */
  --color-teal-50: #e6faf6;
  --color-teal-100: #b8f1e6;
  --color-teal-300: #4dd9c2;
  --color-teal-500: #00bfa6;
  --color-teal-600: #00a38d;
  --color-teal-700: #008774;
  --color-teal-800: #006b5c;
  /* Gold — achievement (decorative, badges, highlights; never body text on white) */
  --color-gold-100: #fdf3cf;
  --color-gold-300: #f8db74;
  --color-gold-500: #f4c430;
  --color-gold-600: #e8b425;
  --color-gold-700: #cc9a1a;
  /* Neutrals: slate scale */
  /* Status */
  --color-success: #16a34a;
  --color-warning: #d97706;
  --color-danger: #dc2626;
  --color-info: #2563eb;

  --font-display: "Plus Jakarta Sans", ui-sans-serif, system-ui;
  --font-sans: "Inter", "Noto Sans", ui-sans-serif, system-ui;
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;
  --radius-xl: 24px;
}
```

**Semantic tokens** (light / dark), used by components: `--background`, `--foreground`, `--surface`, `--surface-raised`, `--muted`, `--muted-foreground`, `--border`, `--primary` (navy-700 / teal-500), `--primary-foreground`, `--accent` (teal-600), `--highlight` (gold-500), `--ring` (teal-500).

**Contrast rules:** teal-500 and gold-500 fail AA as text on white → use teal-700 / navy for text; gold for fills/badges with navy text.

### 8.3 Typography

- Display/headings: Plus Jakarta Sans 600–800. Body/UI: Inter 400–600. Fallback Noto Sans for extended Latin (Ewondo, Fulfulde diacritics).
- Load via `next/font` with `display: swap`, subsets `latin`, `latin-ext`.
- Scale (mobile → desktop): h1 32→48, h2 26→36, h3 20→24, body 16, small 14, caption 12.

### 8.4 Visual language

- Subtle geometric patterns inspired by Ndop/Kente/Bamileke motifs as **SVG backgrounds at 4–6% opacity** on hero sections and empty states only.
- Illustrations: diverse African people in real work contexts (use open illustration sets or commissioned art; no stock clichés).
- Loading: skeletons everywhere; a small animated Carrera mark (gold → teal) for full-page loads.
- Motion: 150–250ms ease-out; respect `prefers-reduced-motion`.

### 8.5 Layout & components

- Mobile-first: 360px base; breakpoints sm 640, md 768, lg 1024, xl 1280, 2xl 1536.
- App shell: mobile **bottom nav** (Home, Learn, Jobs, Passport, Me) + top bar; desktop **sidebar**. Context switcher for organizations (personal ↔ org).
- Core components (shadcn-based): Button, Input, Select, Combobox (skills), DatePicker, Dialog/Sheet, Tabs, Toast (sonner), DataTable (TanStack Table), Kanban (dnd-kit), Stepper, EmptyState, StatCard, Badge (TrustBadge, VerifiedBadge), Avatar, FileUpload (resumable), RichTextEditor (Tiptap), VideoPlayer, ProgressRing, Rating, MatchScore, CurrencyInput (XAF).
- RTL-ready: use logical properties (`ms-*`, `me-*`, `ps-*`, `start-*`) everywhere.

---

## 9. DATABASE (Supabase Postgres)

### 9.1 Conventions

- `id uuid primary key default gen_random_uuid()`; `created_at`, `updated_at timestamptz default now()` (trigger updates `updated_at`).
- snake_case; enums as Postgres enums; soft delete via `deleted_at` where history matters.
- Every table: `alter table ... enable row level security;` + policies **in the same migration**.
- Translatable content: `title jsonb` like `{"en": "...", "fr": "..."}` for platform-owned content (skills, categories). User content has a `language` column instead.
- Search columns: `search tsvector generated always as (...) stored` + GIN index. Use `simple` + `unaccent` config to handle FR and EN together.

### 9.2 Extensions (migration 0001)

`pgcrypto`, `pg_trgm`, `unaccent`, `vector`, `pg_cron`, `pg_net`, `citext`.

### 9.3 Enums

```sql
create type persona as enum ('learner','job_seeker','worker','mentor','entrepreneur','instructor');
create type platform_role as enum ('admin','moderator','support','finance');
create type org_type as enum ('company','institution','startup','ngo');
create type org_member_role as enum ('owner','admin','recruiter','instructor','member');
create type verification_status as enum ('unverified','pending','verified','rejected');
create type skill_source as enum ('self','course','assessment','endorsement','org_verified');
create type content_status as enum ('draft','in_review','published','archived','rejected');
create type lesson_type as enum ('video','audio','text','pdf','quiz','assignment');
create type job_type as enum ('full_time','part_time','internship','apprenticeship','contract','freelance','volunteer');
create type workplace_type as enum ('onsite','hybrid','remote');
create type job_status as enum ('draft','pending_review','published','paused','closed','rejected');
create type application_status as enum ('applied','screening','interview','offer','hired','rejected','withdrawn');
create type payment_status as enum ('pending','succeeded','failed','refunded','cancelled');
create type credential_status as enum ('active','revoked','expired');
```

### 9.4 Core tables (MVP)

**Identity**

- `profiles` — `id uuid pk references auth.users on delete cascade`, `handle citext unique`, `full_name`, `avatar_path`, `headline`, `bio`, `country_code char(2) default 'CM'`, `region`, `city`, `locale text default 'fr'`, `phone`, `date_of_birth` (optional), `gender` (optional, private), `open_to_work bool default false`, `visibility jsonb` (per-section public/connections/private), `onboarding_step int`, `completeness int`, `embedding vector(768)`, `deleted_at`.
- `user_personas` — `(user_id, persona)` pk.
- `platform_roles` — `(user_id, role)` pk; only admins can write.
- `consents` — `user_id, kind ('terms','privacy','marketing','talent_search'), version, granted bool, created_at`.

**Organizations**

- `organizations` — `type org_type, name, slug citext unique, logo_path, cover_path, description, website, email, phone, country_code, city, address, size_range, industry, registration_number (RCCM/NIU), verification verification_status, verified_at, verified_by`.
- `organization_members` — `(org_id, user_id)` pk, `role org_member_role`, `invited_by`, `accepted_at`.
- `organization_invites` — `org_id, email/phone, role, token, expires_at`.
- `verification_requests` — `org_id, documents (storage paths), status, reviewer_id, notes`.

**Skills & Passport**

- `skill_categories` — `slug, name jsonb, parent_id`.
- `skills` — `slug unique, name jsonb, description jsonb, category_id, esco_uri, aliases text[], is_custom bool, search tsvector`.
- `user_skills` — `(user_id, skill_id)` pk, `level smallint check 1..5`, `source skill_source`, `evidence_ref uuid` (course/assessment/credential id), `verified_by_org uuid`, `endorsement_count int`.
- `endorsements` — `endorser_id, user_id, skill_id, comment`, unique (endorser, user, skill), cannot endorse self.
- `experiences`, `educations` — standard fields + `org_id` nullable link.
- `portfolio_items` — `user_id, title, description, url, media_paths text[], skills uuid[], visibility`.
- `credentials` — `user_id, type ('course_certificate','assessment_badge','org_attestation'), title jsonb, issuer_org_id, issuer_name, issued_at, expires_at, status credential_status, verification_code text unique (short, human-friendly), payload jsonb (VC body), signature text, key_id text, revoked_reason`.
- `documents` — `user_id, kind ('cv','cover_letter','id','other'), storage_path, parsed jsonb, ai_feedback jsonb`.

**Academy**

- `courses` — `owner_org_id nullable, instructor_id, slug unique, title, subtitle, description (rich json), language, level ('beginner','intermediate','advanced'), category_id, cover_path, trailer_url, price_minor bigint default 0, currency default 'XAF', status content_status, est_minutes, est_data_mb, certificate_enabled bool, search tsvector, embedding vector(768), rating_avg, rating_count, enrollment_count, published_at`.
- `course_skills` — `(course_id, skill_id)`, `level_gained`.
- `course_modules` — `course_id, position, title`.
- `lessons` — `module_id, position, type lesson_type, title, content jsonb, media_path, media_url, duration_sec, size_mb, is_preview bool`.
- `quizzes` — `lesson_id, pass_mark int, max_attempts int, shuffle bool, time_limit_sec`.
- `quiz_questions` — `quiz_id, kind ('single','multi','true_false','short'), prompt jsonb, options jsonb, answer jsonb (never exposed to client), explanation, points`.
- `quiz_attempts` — `quiz_id, user_id, answers jsonb, score, passed, started_at, submitted_at` (grading via security-definer function).
- `assignments` / `submissions` — rubric jsonb, files, grade, feedback, grader_id.
- `enrollments` — `(course_id, user_id)` unique, `source ('free','purchase','cohort','subscription')`, `progress_pct`, `last_lesson_id`, `completed_at`, `cohort_id`.
- `lesson_progress` — `(enrollment_id, lesson_id)` pk, `completed_at`, `position_sec`.
- `cohorts` — `org_id, course_id, name, starts_on, ends_on, seat_limit`; `cohort_members`.
- `course_reviews` — `course_id, user_id, rating 1..5, comment` (must be enrolled, one per user).

**JobLink**

- `jobs` — `org_id, posted_by, title, description (rich), responsibilities, requirements, type job_type, workplace workplace_type, country_code, region, city, salary_min_minor, salary_max_minor, currency, salary_period ('month','year','hour','project'), salary_visible bool, experience_level, education_level, languages text[], openings int, apply_method ('platform','external_url','email'), apply_url, screening_questions jsonb, status job_status, expires_at, published_at, risk_score int, risk_flags text[], view_count, application_count, search tsvector, embedding vector(768)`.
- `job_skills` — `(job_id, skill_id)`, `required bool`, `min_level`.
- `applications` — `job_id, applicant_id, status application_status, cover_letter, document_id, answers jsonb, match_score int, match_explanation jsonb, rating smallint, source`, unique (job_id, applicant_id).
- `application_events` — `application_id, actor_id, kind ('status_change','note','message','interview'), from_status, to_status, body, created_at` (timeline; notes visible only to org).
- `interviews` — `application_id, scheduled_at, duration_min, mode ('video','phone','onsite'), location_or_link, interviewer_ids uuid[], status`.
- `saved_jobs` — `(user_id, job_id)`.
- `job_alerts` — `user_id, name, filters jsonb, frequency ('instant','daily','weekly'), channels text[], last_sent_at`.

**AI**

- `ai_threads` — `user_id, kind ('assistant','cv_review','interview','skill_gap'), title, context jsonb`.
- `ai_messages` — `thread_id, role, content, tool_calls jsonb, tokens_in, tokens_out, model, cost_micro_usd, latency_ms`.
- `ai_usage_daily` — `(user_id, day)` pk, `messages int, tokens int`.

**Payments**

- `products` — `kind ('course','subscription','job_pack','featured_job'), ref_id, name, price_minor, currency, active`.
- `orders` — `user_id, org_id nullable, product_id, amount_minor, currency, status payment_status, provider, provider_ref, idempotency_key unique, metadata`.
- `payment_events` — `provider, event_id unique, payload jsonb, received_at, processed_at` (webhook idempotency).
- `subscriptions` — `user_id or org_id, plan, status, current_period_end`.
- `ledger_entries` — double-entry style: `account ('platform','instructor:{id}','provider_fees'), order_id, amount_minor, direction ('credit','debit')`.
- `payouts` — `instructor_id, amount_minor, method ('mtn_momo','orange_money','bank'), destination (encrypted/masked), status, approved_by`.

**Messaging & notifications**

- `conversations` — `kind ('direct','application','mentorship'), context_id`; `conversation_members (conversation_id, user_id, last_read_at, muted)`; `messages (conversation_id, sender_id, body, attachments, created_at, edited_at, deleted_at)`.
- `notifications` — `user_id, kind, title jsonb, body jsonb, link, data jsonb, read_at, created_at`.
- `notification_preferences` — `user_id, category, in_app, email, push, sms`.
- `push_subscriptions` — web push endpoints.

**Trust, safety, ops**

- `reports` — `reporter_id, target_type ('job','user','org','course','message','review'), target_id, reason, details, status, resolver_id, resolution`.
- `blocks` — `(blocker_id, blocked_id)`.
- `audit_logs` — `actor_id, action, target_type, target_id, before jsonb, after jsonb, ip inet, user_agent, created_at` (insert-only; no update/delete policies).
- `domain_events` — `type, payload jsonb, created_at, processed_at, attempts, last_error` (outbox/queue).
- `feature_flags` (optional if PostHog used), `site_content` (CMS-lite), `rate_limits`.

### 9.5 RLS patterns (write helpers first, migration 0002)

```sql
create or replace function public.is_platform(role_name platform_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from platform_roles where user_id = auth.uid() and role = role_name);
$$;

create or replace function public.is_admin() returns boolean language sql stable security definer
set search_path = public as $$ select public.is_platform('admin'); $$;

create or replace function public.has_org_role(p_org uuid, p_roles org_member_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from organization_members
                 where org_id = p_org and user_id = auth.uid()
                   and role = any(p_roles) and accepted_at is not null);
$$;
```

Policy examples (agent must write full policies for every table):

- `profiles`: select → public profiles visible to all, private sections filtered by a **view** `public_profiles` that respects `visibility`; update → `id = auth.uid()`.
- `jobs`: select → `status = 'published'` OR `has_org_role(org_id, '{owner,admin,recruiter}')` OR `is_platform('moderator')`; insert/update → org recruiters+.
- `applications`: select → `applicant_id = auth.uid()` OR recruiters of the job's org; insert → applicant only, job must be published; update status → recruiters only (applicant can only set `withdrawn`).
- `application_events` with kind `note`: visible only to org members.
- `quiz_questions.answer`: never selectable by learners → expose questions through a view without `answer`; grading via `security definer` function `submit_quiz_attempt(quiz_id, answers)`.
- `credentials`: owner can read; public verification via function `verify_credential(code)` returning limited fields.
- `audit_logs`: insert via trigger only; select admin only.
- **Every** table gets a pgTAP test proving: anonymous blocked, owner allowed, other user blocked, admin allowed (where intended).

### 9.6 Database functions & jobs

- `handle_new_user()` trigger → create `profiles` row, default persona, notification preferences.
- `compute_profile_completeness(user_id)`.
- `match_jobs_for_user(user_id, limit)` → hybrid score: `0.5 * skill overlap (weighted by required & level) + 0.3 * vector similarity + 0.1 * location fit + 0.1 * recency`. Returns score + explanation JSON.
- `match_candidates_for_job(job_id, limit)` (respects `open_to_work` and consent).
- `search_jobs(query, filters jsonb, page)` and `search_courses(...)` using FTS + trigram + filters.
- `complete_lesson(lesson_id)` → updates progress; when 100% → `issue_course_credential()` → emits `credential.issued` event.
- `job_risk_score(job_id)` trigger on insert/update (scam signals).
- **pg_cron**:
  - every 1 min: process `domain_events` (call Edge Function via pg_net)
  - hourly: instant job alerts; daily 07:00 Africa/Douala: daily digests; weekly Monday digests
  - daily: expire jobs past `expires_at`, recompute course ratings, clean old rate-limit rows
  - nightly: re-embed changed profiles/jobs/courses (embed-worker)

### 9.7 Storage buckets

| Bucket                                                                     | Public | Policy                                                                               |
| -------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------ |
| `avatars`                                                                  | yes    | write own folder `{uid}/*`                                                           |
| `org-assets`                                                               | yes    | write by org admins `{org_id}/*`                                                     |
| `documents` (CVs)                                                          | no     | owner read/write; recruiters read via signed URL only for applications to their jobs |
| `course-media`                                                             | no     | instructor write; enrolled learners read via signed URL; preview lessons public      |
| `submissions`                                                              | no     | learner write own; instructor of course read                                         |
| `certificates`                                                             | no     | owner read; generated by Edge Function                                               |
| `verification-docs`                                                        | no     | org admins write; moderators read                                                    |
| Max sizes and MIME allowlists enforced in bucket config and server action. |

---

## 10. AUTHENTICATION & AUTHORIZATION

- **Methods:** phone OTP (primary in Cameroon, `+237` default country code with E.164 validation), email magic link, Google OAuth. Optional password for users who want it.
- **SMS delivery:** Supabase _Send SMS Hook_ → Edge Function `send-sms` → provider adapter (`android_gateway` | `twilio` | `africastalking` | `orange_sms`). Selected by env var.
- **Bot protection:** Cloudflare Turnstile on sign-in, sign-up, OTP resend, report forms. Enable Supabase Auth CAPTCHA with Turnstile.
- **Sessions:** `@supabase/ssr` cookies; `proxy.ts` refreshes the session and guards `(app)`, `(org)`, `(admin)` route groups. Server Components re-check with `getUser()` (never trust `getSession()` alone on the server).
- **MFA:** TOTP required for platform admins and finance; optional for others.
- **Authorization layers:** (1) RLS, (2) server action guard helpers `requireUser()`, `requireOrgRole(orgId, roles)`, `requirePlatformRole(role)`, (3) UI hides what the user can't do.
- **Account deletion & export:** self-service in settings; export JSON + files ZIP via Edge Function; deletion soft-deletes immediately, hard-deletes after 30 days by cron.

---

## 11. AI CAREER ASSISTANT

### 11.1 Architecture

- `src/server/ai/provider.ts` returns a model from env: `AI_PROVIDER` (`google|groq|openrouter|openai`), `AI_MODEL_CHAT`, `AI_MODEL_FAST`, `AI_MODEL_EMBED`, `AI_EMBED_DIM=768`. Agent must check current model names in provider docs.
- Streaming chat via AI SDK `streamText` in `/api/ai/chat/route.ts`; UI with AI SDK React hooks.
- **Tools** (server-side, typed with Zod, run as the user so RLS applies):
  `searchJobs`, `searchCourses`, `getMyPassport`, `getJobDetails`, `computeSkillGap(targetJobId|targetRole)`, `buildLearningPath`, `draftCoverLetter(jobId)`, `saveJob`, `estimateSalaryRange(role, city)` (from platform job data only; say "not enough data" if < N samples).
- **Structured outputs** (`generateObject` with Zod) for: CV parsing, CV feedback, skill-gap report, interview feedback.
- **RAG**: embeddings of jobs, courses, skills, and help-centre articles in pgvector; similarity search via SQL functions.

### 11.2 Guardrails

- System prompt: career-only scope, answer in the user's language (FR/EN), never invent jobs/courses (only from tools), cite platform links, never request money, no legal/medical/financial advice beyond general info.
- Quotas: `ai_usage_daily` checked before each call (free: 30 msgs/day, Plus: 300). Global monthly budget kill-switch via env `AI_MONTHLY_BUDGET_USD`.
- PII minimization: send only needed profile fields; strip phone/email from prompts.
- Log every call (`ai_messages`) with tokens, cost, latency, model. Admin AI dashboard.
- Prompt files versioned in `src/server/ai/prompts/*.ts` with tests (golden examples) in Vitest using a mock model.

### 11.3 Features

1. **CV Analyzer**: upload PDF/DOCX → extract text (pdf-parse / mammoth in an Edge Function or server) → structured profile + score (0–100) on clarity, impact, ATS-readiness, skills coverage → "Apply suggestions to my Passport" button.
2. **Career Paths**: target role → current vs required skills → ordered learning path with platform courses and estimated weeks.
3. **Interview Coach**: choose job/role → 5–10 questions (behavioural + technical) → per-answer feedback (STAR structure, clarity, content) → summary.
4. **Cover Letter Draft** for a specific job, editable before sending.
5. **Job Match Explanation** displayed on each job card.

---

## 12. PAYMENTS

```ts
// src/server/payments/provider.ts
export interface PaymentProvider {
  name: "notchpay" | "campay" | "stripe";
  initiate(input: {
    orderId: string;
    amountMinor: number;
    currency: "XAF" | "XOF" | "NGN" | "GHS" | "KES" | "USD";
    channel: "mtn_momo" | "orange_money" | "card";
    phone?: string;
    email?: string;
    description: string;
    callbackUrl: string;
  }): Promise<{
    providerRef: string;
    redirectUrl?: string;
    status: "pending" | "succeeded" | "failed";
  }>;
  verify(providerRef: string): Promise<"pending" | "succeeded" | "failed">;
  parseWebhook(
    req: Request,
  ): Promise<{
    eventId: string;
    providerRef: string;
    status: "succeeded" | "failed";
    raw: unknown;
  }>; // MUST verify signature
}
```

Flow: create `order` (pending, idempotency key) → `initiate` → user confirms on phone (USSD push) → UI polls `verify` every 3s up to 2 min and listens on Realtime channel `order:{id}` → webhook (`/api/webhooks/notchpay`) verifies signature → insert `payment_events` (unique `event_id`) → mark order succeeded in a transaction → fulfil (enrollment / subscription / job credits) → ledger entries → notification + receipt email.
Rules: never trust client-side success; amounts always recomputed server-side from `products`; handle late webhooks and duplicate webhooks; reconciliation cron every 15 minutes for orders pending > 10 minutes.

**Monetization (initial):**

- Learners: free courses + paid courses (instructor revenue share, e.g. 70/30); **Carrera Plus** subscription (more AI, CV templates, priority visibility).
- Employers: free basic posting for verified orgs (limited), paid job packs, featured jobs, talent search access.
- Institutions: cohort/licence pricing; credential issuance.

---

## 13. NON-FUNCTIONAL REQUIREMENTS

### 13.1 Performance & low-bandwidth

- PWA: `manifest`, service worker (Serwist), offline shell, offline page, cache of last viewed jobs, saved jobs, and downloaded lessons (text/PDF/audio).
- **Lite mode** toggle (auto-suggested when `navigator.connection.saveData` or slow connection): no autoplay, low-res images, audio-only lessons, no animations.
- Images: AVIF/WebP, responsive sizes; avatars ≤ 200KB; video renditions 240p/360p/720p.
- Server-render everything critical; stream with Suspense; paginate with cursors.

### 13.2 Security

- OWASP ASVS L2 mindset. CSP headers (nonce-based), HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` in `next.config.ts`.
- Rate limits: auth (5/min/IP), OTP (3/10min/phone), AI (quota), applications (30/day/user), messages (60/min), reports (10/day).
- File uploads: MIME + magic-byte check, size limit, filename sanitization, private buckets + signed URLs (short TTL).
- Secrets only in Vercel/Supabase env; `src/lib/env.ts` validates env with Zod at boot. `server-only` import in server modules.
- Dependabot + `pnpm audit` in CI; Gitleaks secret scanning.
- Audit log for admin actions, role changes, payouts, verification decisions, data exports/deletions.

### 13.3 Privacy & compliance

- Comply with Cameroon's personal data protection law and GDPR/NDPR-style principles: consent records, purpose limitation, data export, deletion, breach procedure in `docs/SECURITY.md`.
- Talent search requires explicit `talent_search` consent. Sensitive fields (gender, DOB) optional and private by default.
- Cookie banner only for non-essential analytics; PostHog configured without PII by default.

### 13.4 SEO & growth

- Public job pages with **JobPosting JSON-LD** (eligible for Google Jobs), public course pages with **Course** JSON-LD, public profiles (opt-in), `sitemap.ts` per locale with `hreflang`.
- Open Graph images generated per job/course/profile (`next/og`).
- Share to WhatsApp, Facebook, LinkedIn, copy link. Referral codes (post-MVP).

### 13.5 Observability

- Sentry (client + server + Edge), source maps uploaded in CI.
- PostHog events (Section 16), feature flags for risky features.
- Structured logs in Edge Functions; `docs/RUNBOOK.md` for incidents (Supabase paused, payment webhook failing, AI provider down → fallback provider).

---

## 14. BUILD PHASES (execute in order)

> For each phase: read the prompt, implement, run Definition of Done, update `docs/PROGRESS.md`, commit, push, **stop**.

### PHASE 0 — Project bootstrap & guardrails (Day 1–2)

**Prompt to agent:**

> Create the Carrera repository per Section 7. Initialize Next.js 16 (TypeScript strict, App Router, src dir, Turbopack, ESLint flat config), Tailwind v4, shadcn/ui, next-intl (en, fr; default fr for CM), Prettier, Vitest, Playwright, Husky + lint-staged + commitlint. Create CLAUDE.md, AGENTS.md and .cursor/rules/carrera.mdc from Section 2. Create docs/PROGRESS.md, docs/DECISIONS.md, docs/RUNBOOK.md, docs/SECURITY.md. Add `src/lib/env.ts` (Zod-validated env) and `.env.example`. Initialize Supabase CLI (`supabase init`), add scripts: dev, build, typecheck, lint, test, test:e2e, db:start, db:reset, db:push, db:types, db:test. Create GitHub Actions `ci.yml` (install, typecheck, lint, unit tests, build). Do not build any feature pages yet.

**DoD:** `pnpm dev` runs; `pnpm typecheck && pnpm lint && pnpm test && pnpm build` green; CI green on GitHub; rules files exist.

### PHASE 1 — Design system & app shell (Week 1)

**Prompt:**

> Implement the design system from Section 8: tokens in globals.css (light/dark), fonts via next/font, shadcn components restyled to tokens, brand components (Logo, TrustBadge, VerifiedBadge, MatchScore, ProgressRing, EmptyState, StatCard). Build layouts: marketing layout (header, footer, language switcher, theme toggle), app shell (mobile bottom nav + desktop sidebar + org context switcher placeholder hidden until Phase 3), admin layout. Build a `/[locale]/design` page (dev-only, excluded in production) showcasing every component in both themes. Build the marketing home page (hero with slogan, 4 pillars Learn/Prove/Work/Grow, how-it-works, for employers, for institutions, testimonials placeholder section hidden until real content, FAQ, CTA) fully translated EN/FR. Add PWA manifest and icons. Lighthouse mobile ≥ 90 performance/accessibility on home.

**DoD:** design page complete; home page responsive 360→1440; dark mode; EN/FR; Lighthouse ≥ 90; Playwright smoke test for home in both locales.

### PHASE 2 — Database foundation & auth (Week 2)

**Prompt:**

> Create migrations 0001 (extensions), 0002 (enums + RLS helper functions), 0003 (identity: profiles, user_personas, platform_roles, consents + handle_new_user trigger), with full RLS and pgTAP tests. Link Supabase staging project. Implement auth per Section 10: phone OTP (with +237 default, libphonenumber-js validation), email magic link, Google OAuth, Turnstile, Send-SMS hook Edge Function with provider adapters (implement `console` adapter for dev and `android_gateway` adapter), proxy.ts session refresh + route guards, sign-in/verify pages, sign-out, account settings (profile basics, language, delete account request). Generate DB types. Seed an admin user via seed script reading ADMIN_EMAIL env.

**DoD:** user can sign up/in by phone and email on staging; RLS tests pass; protected routes redirect; Playwright auth test (email magic link via Supabase local Inbucket/Mailpit, or test OTP number).

### PHASE 3 — Onboarding, profiles, organizations (Week 3)

**Prompt:**

> Migrations for organizations, members, invites, verification_requests, skills taxonomy (skill_categories, skills) with seed of ~500 skills relevant to Cameroon's job market (EN/FR names, ESCO URIs where available; include trades, agriculture, health, IT, finance, admin, education, hospitality, construction). Build onboarding wizard (Section 4A) with progress, skippable steps, profile completeness. Build organization creation (company/institution), member invites (email/phone link), roles, org settings, verification request upload, and the org context switcher. Admin: org verification queue (approve/reject with notes, audit log).

**DoD:** new user completes onboarding < 3 minutes; org created, member invited and accepted; admin verifies org; all RLS tests pass.

### PHASE 4 — Skill Passport (Week 4–5)

**Prompt:**

> Implement Section 4B: passport editor (skills with level + source badges, experience, education, portfolio with uploads), public profile `/u/[handle]` with per-section visibility, endorsements (with anti-abuse limits), credentials wallet, credential signing (Ed25519 key in env, `credential-sign` Edge Function producing VC-shaped JSON + signature), public `/verify/[code]` page with QR, ATS-friendly PDF CV export (react-pdf) in FR/EN, share buttons. CV upload stored in `documents` (parsing comes in Phase 7).

**DoD:** public profile renders correctly with privacy; a test credential verifies valid, and a tampered payload fails verification (unit test); PDF export works; Lighthouse ≥ 90 on public profile.

### PHASE 5 — Skill Academy (Week 5–7)

**Prompt:**

> Implement Section 4C. Catalog with filters and FTS search; course page (public, JSON-LD); enrollment (free now; paid after Phase 8 — show price but disable purchase with a clear 'coming soon' only if payments are not live: preferred is to keep paid courses unpublished until Phase 8); lesson player for each lesson type, resume position, Lite mode, downloads; quizzes graded by security-definer function; assignments with instructor grading; progress; auto-issue certificate credential on completion and add course skills to the passport. Instructor studio: course builder with drag-and-drop modules/lessons, media upload (Supabase Storage for ≤50MB, R2 presigned uploads for larger), submit for review, learner analytics. Admin course review queue. Cohorts (institution): create cohort, CSV invite, cohort dashboard.

**DoD:** an instructor publishes a course; a learner completes it and receives a verifiable certificate and passport skills; quiz answers never reach the client (test); E2E test for the full learn flow.

### PHASE 6 — JobLink + ATS (Week 7–9)

**Prompt:**

> Implement Section 4D. Job posting form (rich text, skills with required/min level, salary in XAF, screening questions), moderation for unverified orgs, risk scoring trigger, public job page with JobPosting JSON-LD, search with filters and pagination, saved jobs, saved searches + alerts (cron + email), 1-tap apply with passport + optional cover letter + answers, my applications page with timeline. Employer ATS: kanban by status with dnd-kit, candidate drawer (passport, CV signed URL, answers, notes, rating, timeline), bulk reject with template email, interview scheduling (ICS invite email), talent search (consented users only). Matching: implement `match_jobs_for_user` with skill overlap now; vector part after Phase 7 embeddings. Report job flow → admin reports queue.

**DoD:** employer posts → moderation → published → seeker finds via search → applies → employer moves through pipeline → candidate notified at each step; RLS tests prove candidates can't see notes or other applicants; E2E test.

### PHASE 7 — AI Career Assistant (Week 9–11)

**Prompt:**

> Implement Section 11: provider abstraction, quotas, logging, streaming assistant UI (mobile-friendly, FR/EN), tools, CV analyzer (parse → structured → feedback → apply to passport), skill-gap + learning path, interview coach, cover letter draft. Embedding worker (Edge Function + cron) for profiles/jobs/courses/skills; enable vector part of matching; show match explanations on job cards. Admin AI usage dashboard. Mock model for tests.

**DoD:** quotas enforced; assistant never returns jobs that don't exist (tool-only, tested); CV analysis works for a PDF and a DOCX in FR and EN; costs visible in admin.

### PHASE 8 — Payments & monetization (Week 11–12)

**Prompt:**

> Implement Section 12: products, orders, provider abstraction with Notch Pay adapter (sandbox) and CamPay adapter, checkout UI for MTN MoMo/Orange Money/card with phone number validation and pending-state UX, webhook route with signature verification + idempotency, reconciliation cron, fulfilment (course enrollment, Carrera Plus subscription, employer job packs, featured jobs), receipts (email + PDF), instructor earnings ledger and payout requests, finance admin screens. Publish paid courses.

**DoD:** sandbox payment succeeds end-to-end; duplicate webhook does not double-fulfil (test); failed/cancelled payments handled; ledger balances.

### PHASE 9 — Notifications, messaging, admin, hardening (Week 12–14)

**Prompt:**

> Notifications centre (Realtime), email templates (React Email, FR/EN) for every event, web push, preferences. Messaging (direct + application threads) with Realtime, read receipts, block/report. Complete admin console (Section 4H) with audit log viewer. Security headers + CSP, rate limits, Sentry, PostHog events (Section 16), Serwist PWA offline support + Lite mode, sitemap/robots/OG images, accessibility audit (axe in Playwright), performance pass, data export/deletion. Write RUNBOOK and SECURITY docs.

**DoD:** all checks green; axe no serious violations on key pages; Lighthouse ≥ 90 on home, jobs, course, profile; backups/restore tested on staging.

### PHASE 10 — Launch prep (Week 15–16)

- Content: 20+ launch courses (partner institutions, e.g. local universities and training centres), 100+ verified jobs from pilot employers.
- Legal pages (Terms, Privacy, Cookie, Employer policy, Community guidelines) FR/EN reviewed by a lawyer.
- Upgrade to paid tiers where required (Vercel commercial use, Supabase backups).
- Production project, custom domain, email domain auth (SPF/DKIM/DMARC), status page.
- Beta with 200 users (students + 10 employers) → fix → public launch.

### Release 2 / 3 phases

- **Phase 11** Workforce Network (connections, feed, groups, events, mentorship).
- **Phase 12** Gigs marketplace (listings, quotes, milestone payments, reviews).
- **Phase 13** Entrepreneur Hub (resources, funding DB, showcase, co-founder finder, investor intros).
- **Phase 14** WhatsApp bot + SMS alerts, additional locales, native app evaluation.

---

## 15. CI/CD

**Branches:** `main` (production) ← `develop` (staging) ← `feat/*`. PRs required; squash merge.

**`.github/workflows/ci.yml`** (on PR + push): checkout → pnpm setup with cache → install → typecheck → lint → unit tests (Vitest, coverage) → build → upload Sentry sourcemaps (main only).

**`.github/workflows/db.yml`**: on PR touching `supabase/**`: start local Supabase (Docker in CI) → `supabase db reset` → `supabase test db` (pgTAP) → `supabase gen types` diff check. On merge to `develop`: `supabase db push` to staging. On merge to `main`: `supabase db push` to production (requires manual approval via GitHub Environments).

**`.github/workflows/e2e.yml`**: run Playwright against the Vercel preview URL (wait for deployment) for critical flows: auth, onboarding, apply to job, complete lesson, checkout (sandbox).

**Vercel:** Git integration; preview deployments per PR (pointing to staging Supabase); production on `main`. Env vars per environment.

**Secrets (GitHub & Vercel):** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable key), `SUPABASE_SERVICE_ROLE_KEY` (secret key), `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF_STAGING/PROD`, `TURNSTILE_SITE_KEY/SECRET`, `RESEND_API_KEY`, `AI_PROVIDER`, `AI_MODEL_*`, provider API keys, `NOTCHPAY_PUBLIC_KEY/SECRET/WEBHOOK_SECRET`, `CAMPAY_*`, `CREDENTIAL_SIGNING_KEY` (Ed25519 private, base64), `CREDENTIAL_KEY_ID`, `R2_*`, `SENTRY_DSN/AUTH_TOKEN`, `NEXT_PUBLIC_POSTHOG_KEY/HOST`, `SMS_PROVIDER`, `SMS_GATEWAY_URL/TOKEN`.

---

## 16. ANALYTICS & SUCCESS METRICS

**North-star:** _Verified outcomes per month_ = hires + paid gigs + certificates earned and used in an application.

| Metric                                           | Target (6 months after launch)                            |
| ------------------------------------------------ | --------------------------------------------------------- |
| Activation: profile ≥ 70% complete within 7 days | 40% of sign-ups                                           |
| Stickiness: DAU/MAU                              | 20–25%                                                    |
| W4 retention                                     | ≥ 25%                                                     |
| Course completion (free) / (paid)                | ≥ 25% / ≥ 50%                                             |
| Applications per active job seeker / month       | ≥ 3                                                       |
| Employer response rate within 7 days             | ≥ 60%                                                     |
| Placement within 90 days of active search        | 15–25%                                                    |
| Verified jobs share                              | ≥ 90% of published jobs                                   |
| Scam reports per 1,000 jobs                      | < 5                                                       |
| Revenue                                          | Break-even target revisited with real CAC/ARPU after beta |

**PostHog events (snake_case):** `signed_up`, `onboarding_completed`, `skill_added`, `credential_issued`, `profile_shared`, `course_viewed`, `course_enrolled`, `lesson_completed`, `course_completed`, `job_viewed`, `job_saved`, `job_applied`, `application_status_changed`, `ai_message_sent`, `cv_analyzed`, `checkout_started`, `payment_succeeded`, `payment_failed`, `report_submitted`.

---

## 17. MULTILINGUAL

- Locales: `fr` (default for Cameroon), `en`. Detect from user setting → cookie → `Accept-Language`.
- URL: `/fr/...`, `/en/...`. `hreflang` alternates on all public pages.
- Message files namespaced by feature (`common`, `auth`, `passport`, `academy`, `jobs`, `ats`, `assistant`, `payments`, `admin`, `emails`). CI check: every key exists in both files (script `pnpm i18n:check`).
- Formatting: `Intl.NumberFormat('fr-CM', { style: 'currency', currency: 'XAF' })` → "25 000 FCFA"; dates in Africa/Douala.
- User content (courses, jobs) declares its language; search covers both. AI can translate job/course descriptions on demand (cached).
- RTL: logical CSS properties now; `dir` attribute driven by locale for future `ar`.

---

## 18. TESTING STRATEGY

| Layer         | Tool                                   | What                                                                                                                                             |
| ------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| DB            | pgTAP (`supabase test db`)             | Every RLS policy, security-definer functions, triggers (completion → credential, risk score)                                                     |
| Unit          | Vitest                                 | Zod schemas, money/dates utils, matching explanation, payment adapters (mocked HTTP), credential sign/verify, AI prompt builders with mock model |
| Component     | Vitest + Testing Library               | Forms, kanban, player controls                                                                                                                   |
| E2E           | Playwright (mobile + desktop projects) | Auth, onboarding, publish course → complete → verify credential, post job → apply → hire, checkout sandbox, admin moderation                     |
| Accessibility | @axe-core/playwright                   | Key pages                                                                                                                                        |
| Performance   | Lighthouse CI                          | Home, jobs list, job page, course page, profile                                                                                                  |

Coverage target: 70% lines on `src/server/**` and `src/lib/**`.

---

## 19. SEED DATA (dev/staging only)

- 500+ skills (EN/FR) across sectors; 30 categories.
- Cities/regions of Cameroon (10 regions, main cities: Yaoundé, Douala, Bertoua, Garoua, Maroua, Ngaoundéré, Bamenda, Buea, Bafoussam, Ebolowa, Kribi, Limbe…).
- 5 demo organizations (2 companies, 2 institutions, 1 NGO), 20 demo jobs, 6 demo courses with lessons and quizzes, 30 demo users across personas.
- Seed must be idempotent and **never run in production**.

---

## 20. RISKS & MITIGATIONS

| Risk                                                       | Mitigation                                                                          |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Scope creep                                                | Strict release plan (Section 4); feature flags; one phase at a time                 |
| Fake jobs / scams                                          | Org verification, risk scoring, moderation, reporting, policy                       |
| Low trust in online certificates                           | Signed credentials, institution partnerships, employer verification of skills       |
| Poor connectivity                                          | PWA, Lite mode, small payloads, offline lessons, SMS/WhatsApp alerts                |
| Payment integration delays                                 | Provider abstraction, two providers, sandbox early, manual fallback for payouts     |
| AI cost spikes                                             | Quotas, budget kill-switch, cheap fast models for simple tasks, caching             |
| Free-tier limits (Supabase pausing, Vercel non-commercial) | Uptime pinger during pilot; upgrade before monetization; documented in DECISIONS.md |
| Agent produces stubs/incomplete features                   | Agent Rules + DoD + CI gates + human review per phase                               |
| Data protection                                            | Consent model, minimal PII, export/delete, audit logs, private buckets              |

---

## 21. FIRST COMMANDS (developer, Windows PowerShell)

```powershell
# prerequisites: Node LTS, pnpm (corepack enable), Git, Supabase CLI (scoop or npm), GitHub CLI
mkdir carrera; cd carrera
git init
# put this file at docs/MASTER_SPEC.md, then open the folder in Cursor or run `claude`
# Prompt: "Read docs/MASTER_SPEC.md fully. Execute PHASE 0 only. Follow Section 2 rules. Stop when PHASE 0 DoD passes."
```

**Recommended MCP servers** for Cursor/Claude Code: Supabase MCP (schema, SQL, logs — point at _staging_ only, read-only for production), GitHub MCP, Context7 (up-to-date library docs), Playwright MCP (visual checks).

---

_End of specification. Changes to this file must be versioned and summarized in docs/DECISIONS.md._
