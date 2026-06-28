# Tasks — establish-unified-platform

> **Execution track (2026-06-28, owner-approved).** Supersedes the original
> localhost-only sequencing per design decisions **D8–D10**. The surviving platform
> app is `apps/web-menu` on Convex `senik:fulala-platform-menu` (single canonical
> backend); commerce primitives are added to it, ported from `apps/web-site`. Live
> sites (`fulala-public`, `fulala-live-menu`) and their old Convex deployments are
> never written to or cut over here. Work one milestone at a time, verify (binary
> truth: real browser + clean console), commit, then advance.

## ✅ Phase 0 — Monorepo foundation (`platform-foundation`) — DONE
- [x] 0.1 Turborepo scaffold (`turbo.json`, root `package.json` pinned `pnpm@9.15.0`, `pnpm-workspace.yaml`, root `pnpm-lock.yaml`)
- [x] 0.2 `packages/config` shared strict tsconfig (UnoCSS config lands in Milestone A)
- [x] 0.2a **F1 fixed** — isolated local Convex provisioned (`fulala-platform-menu` + `fulala-platform-site`, team `senik`); no `.env*` points at prod
- [x] 0.3 `apps/web-menu` boots in localhost (Vite :5173, local Convex :3210), clean console
- [x] 0.4 `apps/web-site` source present; backend provisioned (boot/migrate deferred to consolidation)
- [x] 0.5 `pnpm dev` / `dev:menu` bring up app + Convex; documented in README
- [x] 0.6 Verified: web-menu renders against local Convex; no production references remain
- [x] 0.7 **Real data imported** — read-only export from prod `cheery-setter-27` → local (28 menu items); local matches live menu.fulala.cz (Týden #3 · červen 2026)

## Milestone A — Menu + `/tv` on UnoCSS, overflow-safe, responsive (`platform-foundation`) ← NEXT
- [ ] A.1 Add UnoCSS to `apps/web-menu`: swap `@tailwindcss/vite` → `unocss/vite`; `uno.config.ts` (`presetWind3` + `presetAttributify`); keep `tokens.css` CSS vars untouched
- [ ] A.2 Replace `@import "tailwindcss"` with UnoCSS virtual import; remove tailwind deps
- [ ] A.3 **Overflow-guard preflights** in `uno.config.ts`: `img/video/svg{max-width:100%}`, flex/grid children `min-width:0`, `:where(body){overflow-x:clip}`, long-token wrapping — the actual "nothing escapes the renderer" guarantee
- [ ] A.4 Add **CVA** (`class-variance-authority`); convert ad-hoc conditional classes on shared atoms (badge, button, allergen chip) to typed variants
- [ ] A.5 Visual-parity gate: before/after screenshots of `/`, `/order`, `/tv-noodles`, `/tv-dumplings`, `/tv-info` at desktop / tablet / mobile / portrait-TV — zero overflow/overlap, ≤0.1% drift
- [ ] A.6 Verify: clean console at every breakpoint; `pnpm --filter @fulala/web-menu check` green

## Milestone B — Seating + crypto-secure QR (`qr-provisioning`, `staff-control-center`)
- [ ] B.1 Add commerce tables to web-menu Convex schema: `floorPlans`, `tables` (position/capacity/shape/status/floorId), `qrCodes`, table-bound `orders`, `reservations`, `adminUsers`/roles — ported/adapted from `apps/web-site`
- [ ] B.2 Seed 2 floor plans: **2nd floor (9 tables)** + **top floor (3 tables)** = 12 tables
- [ ] B.3 **Crypto QR**: replace guessable `code` with a 128-bit random token (URL-safe) + optional HMAC signature; generate / bulk-generate / rotate / deactivate mutations
- [ ] B.4 Scan tracking: idempotent `openSessionFromScan` (fixes F5 over-count); records scan count + last-scan; rotated/deactivated codes refuse sessions
- [ ] B.5 Table-scoped session security: a scan opens a session bound to exactly one table; items attribute only to that table's active order
- [ ] B.6 Admin: floor-plan + table editor; QR provisioning panel (role-gated)
- [ ] B.7 Verify: scan → session → rotate-invalidates-old → deactivate-blocks, per qr-provisioning scenarios

## Milestone C — Real-time per-table ordering (`order-orchestration`)
- [ ] C.1 Order lifecycle on canonical model (`draft→submitted→confirmed→preparing→ready→completed`, `cancelled`); single VAT source (default **12%**, fixes F3)
- [ ] C.2 Guest flow: `/order/[tableCode]` → table-scoped cart → submit against table's tab; live Convex sync
- [ ] C.3 Server-authoritative option validation + price recompute at submission (uses `optionGroups`)
- [ ] C.4 Staff manual entry (`source=staff`) on the same model; daily order numbering (Prague TZ reset)
- [ ] C.5 Verify: two clients on the same table see live-synced order; guest + staff orders land on one board

## Milestone D — Staff dashboard / KDS / print (`staff-control-center`)
- [ ] D.1 Real-time control center: all tables + statuses + bound/active QR + recent scans (one view, live)
- [ ] D.2 Unified order board (KDS): orders grouped by state, aging cues; advance state via shared lifecycle
- [ ] D.3 "Given out" tracking + customer-facing live order-status view (paid/unpaid)
- [ ] D.4 Print: order/kitchen ticket print path; provision/rotate/deactivate QR from dashboard (role-gated)
- [ ] D.5 Perf: `dailyStats` rollup + `by_active` indexes (fixes F6 full-table scans)
- [ ] D.6 Verify: visual end-to-end; updates propagate live across dashboard + guest views

## Milestone E — Reservations + payments/deposits (`online-payments`)
- [ ] E.1 Public web reserve-ahead flow (reuse `reservations`); guest vs managed customers
- [ ] E.2 Provider-agnostic payment interface + **stub provider** (local); typed-error IO edge
- [ ] E.3 Idempotent capture; reconcile payment status with order status; pay-via-QR vs pay-at-counter recorded
- [ ] E.4 Deposits for reservations/events
- [ ] E.5 Verify: full pay-via-QR loop end-to-end with stub; deposit recorded

## Ship — Convex Cloud + Vercel `fulala-platform` (D10)
- [ ] S.1 Promote `fulala-platform-menu` to a **Convex Cloud prod** deployment (`npx convex deploy`)
- [ ] S.2 Create **new** Vercel project `fulala-platform` (team `senik`), `@sveltejs/adapter-vercel`, env wired to Cloud
- [ ] S.3 Strict pre-launch: secure auth hash (Argon2id/scrypt, fixes F4), env validation, build green
- [ ] S.4 Deploy preview → smoke test → production; **do not touch** `fulala-public`/`fulala-live-menu`
- [ ] S.5 README: local `npx convex dev` → prod workflow + provisioning history (from fulala.cz / menu.fulala.cz)

## Later (gradual migration / out of scope for Sunday)
- [ ] L.1 Migrate `apps/web-site` public pages (story/gallery/contact/reservations) into the platform
- [ ] L.2 Extract canonical backend + domain into `packages/backend` + `@fulala/domain` (XState/Effect.ts) per D1–D4
- [ ] L.3 Real payment-gateway selection (Stripe / Comgate / GoPay)
- [ ] L.4 Optional `packages/ui-embed` Lit embed-anywhere widget (D9)
- [ ] L.5 Hetzner self-host evaluation
