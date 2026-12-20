# Progress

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
