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
