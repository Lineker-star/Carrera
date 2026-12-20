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

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
