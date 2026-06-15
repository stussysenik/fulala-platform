# Tasks — establish-unified-platform

> All tasks are **localhost-only**. No task may read from, write to, or deploy any production environment. Production provisioning is a separate, owner-approved phase.

## Phase 0 — Monorepo foundation (`platform-foundation`)
- [ ] 0.1 Scaffold Turborepo at root (`turbo.json`, root `package.json` with `packageManager: pnpm@<pinned>`, `pnpm-workspace.yaml`, enable pnpm via Corepack, add pnpm to Nix flake; drop per-app `bun.lock*` in favor of root `pnpm-lock.yaml`)
- [ ] 0.2 Create `packages/config` (shared `tsconfig` with `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`; lint; shared `uno.config.ts`)
- [ ] 0.2a **F1 fix**: provision a separate isolated dev Convex deployment; ensure NO `.env*` points dev at a production deployment (`cheery-setter-27`/`jovial-perch-285`)
- [ ] 0.3 Move `menu.fulala.cz` source into `apps/web-menu`, re-point imports, boot in localhost
- [ ] 0.4 Move `fulala.cz` source (`fulala-public`) into `apps/web-site`, re-point imports, boot in localhost
- [ ] 0.5 Root dev command brings up both apps + local Convex; document in README
- [ ] 0.6 Verify: both apps render in localhost against dev/local Convex; no production references remain

## Phase 1 — Headless domain core (`order-orchestration`, `unified-backend`)
- [ ] 1.1 Create `@fulala/domain` (pure TS, no UI deps): `Cents` brand, money/VAT pricing functions (default 12%)
- [ ] 1.2 Port pure modules from menu app: `pricing`, `optionValidation`, `billSplit`, `dayKey`, holidays (with tests)
- [ ] 1.3 Implement order lifecycle **XState** machine (`draft→submitted→confirmed→preparing→ready→completed`, `cancelled`) with exhaustive guards + unit tests
- [ ] 1.4 Implement table-session machine (scan → active session → closed)
- [ ] 1.5 Verify: `@fulala/domain` builds with zero `svelte`/DOM dependency; tests green

## Phase 2 — Unified backend (`unified-backend`)
- [ ] 2.1 Author canonical Convex schema in `packages/backend` (menu, orders, tables, qrCodes, payments, auth, settings)
- [ ] 2.2 Single-source VAT/pricing config (default 12%, optional per-item override)
- [ ] 2.3 Auth + roles (owner/manager/staff) ported from site app; gate staff mutations
- [ ] 2.4 Pure mapping functions: legacy menu schema → canonical; legacy site schema → canonical (with tests)
- [ ] 2.5 Seed dev deployment from **exported** snapshots (no live connection; **F2**: exports must use `--include-file-storage` or reconstruct images from static `/images`); verify data parity
- [ ] 2.7 Adopt `media` registry as canonical image store; resolve image URLs on-read (signed), never persist deployment URLs
- [ ] 2.6 Verify: full order lifecycle drivable through Convex functions alone (headless contract test)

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
