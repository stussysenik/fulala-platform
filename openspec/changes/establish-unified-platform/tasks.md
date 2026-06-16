# Tasks — establish-unified-platform

> All tasks are **localhost-only**. No task may read from, write to, or deploy any production environment. Production provisioning is a separate, owner-approved phase.

## Phase 0 — Monorepo foundation (`platform-foundation`) ✅ reconciled 2026-06-16 (evidence-checked against repo state)
- [x] 0.1 Scaffold Turborepo at root — `turbo.json` ✓, `pnpm-workspace.yaml` ✓, root `packageManager: pnpm@9.15.0` ✓; no active per-app `bun.lock*` (only an archived copy under `_inspect/`). _N/A: no `flake.nix` exists in this repo, so "add pnpm to Nix flake" does not apply._
- [x] 0.2 Create `packages/config` — present ✓ with shared `uno.config.ts` ✓ and shared tsconfig.
- [x] 0.2a **F1 fix** — `apps/*/.env.local` use isolated local Convex (`anonymous:anonymous-web-site` / empty); the only `cheery-setter-27` string is an explanatory comment documenting the removed prod ref, not a live deployment target.
- [x] 0.3 Move `menu.fulala.cz` source into `apps/web-menu` — present ✓, boots in localhost.
- [x] 0.4 Move `fulala.cz` source (`fulala-public`) into `apps/web-site` — present ✓, boots in localhost.
- [x] 0.5 Root dev command (`turbo run dev`) brings up both apps + local Convex; documented in README ✓.
- [x] 0.6 Verify — last session confirmed `/`, `/menu`, `/admin/login` = 200 and a full QR order flow end-to-end on local Convex; no live production references remain in env.

## Phase 1 — Headless domain core (`order-orchestration`, `unified-backend`) ✅ 2026-06-16 — 34/34 tests green, tsc clean
- [x] 1.1 Create `@fulala/domain` (pure TS, no UI deps) — `Cents` branded integer-haléř money (`money.ts`); VAT/pricing default **12% inclusive** (F3 fix), `Cents`-based (`pricing.ts`).
- [x] 1.2 Port pure modules from menu app — `pricing`, `optionValidation`, `billSplit` (re-based on `Cents`), `dayKey`, `holidays`, all with tests.
- [x] 1.3 Order lifecycle **XState** machine (`orderMachine.ts`): `draft→submitted→confirmed→preparing→ready→served→completed`, `cancelled` from any pre-completion state; settlement-gated completion; takeout auto-serve; `stateVersion` optimistic-concurrency token; structural `ORDER_TRANSITIONS` mirror + helpers; 7 unit tests.
- [x] 1.4 Table-session machine (`tableSessionMachine.ts`): `idle→active→closed` with **idempotent re-scan** (F5 fix); 4 unit tests.
- [x] 1.5 Verify — `tsc --noEmit` passes with DOM lib dropped (purity enforced structurally); only runtime dep is `xstate`; no `svelte`/`$app`/DOM imports; `vitest run` = 34/34 green.

## Phase 2 — Unified backend (`unified-backend`) ✅ 2026-06-17 — deployed live to local anon Convex, contract green
- [x] 2.1 Canonical Convex schema (`packages/backend/convex/schema.ts`): settings, media, categories, menuItems, floorPlans, tables, **tableSessions**, qrCodes, **orders + orderItems** (snapshots), orderSequences, payments, reservations, adminUsers, adminSessions. Money = integer haléř; order status mirrors `@fulala/domain`. Deployed live (all indexes created).
- [x] 2.2 Single-source VAT (`settings.ts` `vat-config`, default 12% inclusive from `@fulala/domain`); optional per-item `vatRate` override on `menuItems`.
- [x] 2.3 Auth + roles (`auth.ts` login/logout/me ported; `lib/guards.ts` `requireRole` owner>manager>staff). F4 weak-hash flagged, deferred to prod phase.
- [x] 2.4 Pure mapping functions — `src/migrate/legacyMenu.ts` (menu app) + `legacySite.ts` (site app) → canonical, reusing `@fulala/domain` money/options; **8/8 vitest green**.
- [x] 2.5 Seed (`seed.ts seedAll`, idempotent) — ran live on local anon deployment (categories, menu items in haléř, floor plan + 6 tables, owner login, 12% VAT). Images left for `/images` attach (F2). _Full legacy-data import still awaits owner's `--include-file-storage` export._
- [x] 2.7 `media` registry + on-read signed URLs (`menu.ts resolveMediaUrl` via `ctx.storage.getUrl`); no deployment URLs persisted.
- [x] 2.6 Headless contract **verified LIVE** (`contractCheck.ts runContractCheck`): seed→browse→create→add(2×=29800 haléř)→submit→confirm→preparing→ready→settle→served→completed (v7), `ok:true`. Drives only public Convex functions, zero web layer. tsc clean.

## Phase 3 — Migrate apps onto unified backend (`platform-foundation`)
- [ ] 3.1 Re-point `apps/web-menu` at unified backend; verify menu + cart + submit in localhost
- [ ] 3.2 Re-point `apps/web-site` at unified backend; verify reservations + admin in localhost
- [ ] 3.3 Remove app-local order/VAT logic; route through `@fulala/domain` + backend

## Phase 4 — QR provisioning (`qr-provisioning`)
- [ ] 4.1 Backend: generate / bind-to-table / bulk-generate / rotate / deactivate; scan tracking
- [ ] 4.2 Table-scoped session security (scan → table-scoped session; inactive/rotated codes refuse ordering)
- [ ] 4.3 Verify: scan flow + rotation + deactivation behave per spec scenarios in localhost

## Phase 5 — Ordering modes on one spine (`order-orchestration`)
- [ ] 5.1 Dine-in QR entry → table-bound order
- [ ] 5.2 Order-ahead entry (`source=online`, `fulfillment=takeout`)
- [ ] 5.3 Staff manual entry (`source=staff`)
- [ ] 5.4 Server-authoritative option validation + price recompute at submission
- [ ] 5.5 Daily order numbering (Prague TZ reset)
- [ ] 5.6 Verify: all three sources land on one board and share the lifecycle

## Phase 6 — Payments (`online-payments`)
- [ ] 6.1 Provider-agnostic interface + **stub provider** for localhost
- [ ] 6.2 Payment **XState/Effect.ts** edge inside Convex action; typed errors
- [ ] 6.3 Idempotent capture; reconcile payment status with order status
- [ ] 6.4 Pay-via-QR vs pay-at-counter choice recorded on order
- [ ] 6.5 Verify: full pay-via-QR loop demonstrable end-to-end on localhost with stub

## Phase 7 — Staff control center (`staff-control-center`)
- [ ] 7.1 Real-time dashboard: all tables + all active QR codes + scan activity
- [ ] 7.2 Provision/rotate/deactivate QR from dashboard (role-gated)
- [ ] 7.3 Unified live order board (KDS) with aging cues; advance state via shared machine
- [ ] 7.4 Customer-facing live order-status view (incl. paid/unpaid)
- [ ] 7.6 **⌘K launcher reaches every staff surface** (owner ask 2026-06-17): wire the existing `CommandPalette.svelte` / DevToggle to deep-link all new views — order board, tables/floor, QR provisioning, payments, order `?status` — role-gated.
- [ ] 7.5 Verify: visual end-to-end via FlowDeck/browser; updates propagate live

## Phase 8 — UnoCSS migration (`platform-foundation`) — owner-locked CSS engine swap
- [ ] 8.0 Build shared `uno.config.ts` in `packages/config` (presets: `presetWind3` + `presetAttributify` + `presetTypography`); lift Tailwind `@theme` tokens + `theme/defaults.ts` into `theme`
- [ ] 8.1 `apps/web-menu`: swap `@tailwindcss/vite` → `unocss/vite`, drop `@import "tailwindcss"` (CSS-var theming untouched) — verify TV + menu visuals
- [ ] 8.2 `apps/web-site`: Phase 0 compat mode (`presetWind3` keeps existing classes), port hand-written `app.css` blocks to `shortcuts`/`preflights`
- [ ] 8.3 Visual-parity gate: Storybook + Playwright screenshot snapshots before/after (≤0.1% tolerance)
- [ ] 8.4 Attributify opt-in on new/touched components only (full AST codemod deferred/optional)

## Phase 9 — Cleanup + verification
- [ ] 8.1 Retire duplicate legacy tables/models within the monorepo
- [ ] 8.2 `turbo run check test` green across all packages/apps
- [ ] 8.3 End-to-end localhost demo: provision QR → scan → order (3 modes) → pay (stub) → board → status
- [ ] 8.4 `openspec validate establish-unified-platform --strict` passes

## Out of scope (separate, owner-approved phase)
- [ ] P.1 Real payment-gateway selection + integration
- [ ] P.2 Production provisioning + cutover of live links
- [ ] P.3 Hetzner self-host migration
