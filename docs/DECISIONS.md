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
