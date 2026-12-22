# How Carreraa works

Carreraa is a career operating system for Africa (pilot: Cameroon, French and English). One loop drives everything: **Learn → Prove → Work → Grow**.

## The loop

1. **Learn** – The Academy offers courses (modules → lessons, quizzes, assignments). Learners enrol (free, paid or through an institution cohort), track progress and review courses.
2. **Prove** – Finishing a course issues a signed credential with a public verification page (`/verify/{code}`, QR code). Skills land in the **Skill Passport** with an evidence source (self-declared, course, assessment, peer endorsement, employer/institution verified). The public profile `/u/{handle}` has per-section privacy controls and a PDF CV export.
3. **Work** – JobLink lists jobs from verified organisations (new organisations pass moderation first, scam signals are scored). Each job shows a match score against your Passport. You apply in one tap, track the application and talk to the recruiter. Employers run an ATS pipeline (Applied → Screening → Interview → Offer → Hired/Rejected), schedule interviews and search opted-in talent. Gigs lets skilled workers publish services and receive quotes with milestones.
4. **Grow** – The Network (connections, follows, feed, groups, events, Q&A, mentors), the Entrepreneur Hub (guides, startups, co-founder finder) and the AI Career Assistant (chat with tools, CV analysis, skill-gap path, interview practice) help you move up or start a business.

## Sister platforms

**ACADEXXA** (courses and certificates): its public catalogue is mirrored in Learn, each course opens on ACADEXXA, and learners can add ACADEXXA certificates to their Passport (shown as declared, verifiable on ACADEXXA). **One Village** (jobs, short missions, freelance services): linked from Jobs, Gigs, the landing page and footer. Both are products of the same group; deeper sync needs partner APIs (see LAUNCH.md section 10).

## Who uses it

Learners/job seekers, employers, institutions and instructors, mentors, entrepreneurs, and platform staff (admin console). A user can hold several personas and act for organisations through the org switcher.

## Architecture

- **Frontend**: Next.js 16 App Router, React 19, Tailwind v4, next-intl (fr, en; beta pt, ar). Server Components by default; it installs as a PWA (offline page, push, install prompts).
- **Backend**: Supabase Postgres with row-level security on every table, SQL functions (RPC) for rules, Auth (phone OTP, email link, Google), Storage (private buckets), Realtime (messages, notifications).
- **Server code** (`src/server/**`): queries and Server Actions validate with Zod and return `ActionResult`. The service-role key is used only in server-only code (payments, workers, signed URLs).
- **Payments**: provider abstraction (Notch Pay, CamPay, mock) with signed, idempotent webhooks; instructor earnings ledger; manual payout approval.
- **Notifications**: one pipeline writes in-app notifications, then a worker delivers email (Resend), web push, and opt-in SMS/WhatsApp. A WhatsApp/USSD bot searches jobs and pauses alerts.
- **Safety**: CSP with nonces, RLS, audit log, reports, blocks, consent and data export/deletion.

## Trying it with demo data

`node --env-file=.env.production.local scripts/seed-demo.mjs --yes` creates 8 demo users (`@carrera-demo.invalid`), 2 organisations, 5 courses, 11 jobs, network content, gigs and hub items. `unseed-demo.mjs --yes` removes all of it. Set `DEMO_PASSWORD` to sign in as a demo user. Credentials, payments and funding data are never seeded.
