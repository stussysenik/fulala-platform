# todo — establish-unified-platform

> Source of truth for execution. Localhost-only. No production deploys.
> HARD GATE: localhost must be validated by the owner before any phase beyond 0.

## Tonight — QR MVP (contained: localhost + ephemeral tunnel, NO prod)
> Goal: scan a table QR on a phone → production-grade order flow (mobile + web).
> Backend: existing `apps/web-site` Convex (transitional). Reachability: Cloudflare Quick Tunnel.
> Guardrail: NO `vercel deploy` / `convex deploy` / `backup:prod`. Live sites untouched.

- [x] Verify prod isolation (repo = fulala-platform; apps point at 127.0.0.1:3210; prod refs inert)
- [x] Add idempotent `seedTables` mutation (floor plan + 6 tables) — `convex/seed.ts`
- [x] Vite: allow `*.trycloudflare.com` host + bind 0.0.0.0 — `vite.config.ts`
- [x] Local Convex up (auto "without an account", isolated local DB 127.0.0.1:3210)
- [x] Seed menu (6 items) + tables (6) + floor plan (`seedMenu`, `seedTables`)
- [x] Local/offline QR rendering — `lib/components/QrCode.svelte` + admin page; removed api.qrserver.com
- [x] Floor-plan live counts/DX: occupancy %, guests seated/total, free seats; drag no longer flips status
- [x] Two cloudflared tunnels (web :5175 + Convex :3210) so phones reach BOTH app and data
- [x] Generate-for-all-tables (6 QR auto-encode tunnel URL)
- [x] VERIFIED end-to-end over tunnel: scan → menu → order → "Order Placed ORD-432749"
- [x] VERIFIED: order persisted (pending), Table 1 auto-flipped to occupied, floor-plan counts updated
- [ ] NEXT: Qerko-style pay flow (pay-at-table / split / tip) on `/order` — design captured, not built
- [ ] NEXT: VAT is hardcoded 21% (F3) — make configurable + default 12% (local order logic)
- [ ] NEXT (tunnels are ephemeral): for a stable phone URL, re-run tunnel or move to unified backend

## Phase 0 — Monorepo foundation (AWAITING OWNER VALIDATION)
- [x] Locate both source apps (web-site = fulala-public, web-menu = fulala-live-menu)
- [x] Verify F1 firsthand (.env.local → cheery-setter-27 production)
- [x] Enable pnpm via Corepack (9.15.0)
- [x] git init (local, commit often)
- [x] Root scaffold: package.json (packageManager pnpm), pnpm-workspace.yaml, turbo.json, tsconfig base, .gitignore
- [x] packages/config: strict tsconfig + shared uno.config.ts (Phase 8 prep)
- [x] Move fulala-live-menu source → apps/web-menu
- [x] Move fulala-public source → apps/web-site
- [x] F1 fix: rewrite apps/web-menu/.env.local off production (local/isolated dev only)
- [x] Drop per-app bun.lock* / package-lock.json → root pnpm-lock.yaml
- [x] pnpm install at root (32.6s, clean)
- [x] web-site build-env fix (PUBLIC_CONVEX_URL, PUBLIC_LIVE_MENU_URL) — build was hard-failing
- [x] Both apps `pnpm build` green
- [x] Create private GitHub repo stussysenik/fulala-platform, push main
- [x] Boot both apps on localhost (web-menu :5180, web-site :5181 — HTTP 200)
- [ ] Owner provisions local Convex (`npx convex dev` → "without an account") — interactive, owner-owned
- [ ] **STOP — owner validates localhost in browser**

## Phase 0 — Review
- Monorepo: Turborepo + pnpm workspace; both SvelteKit apps build and boot on localhost.
- F1 neutralized: no `.env*` references production `cheery-setter-27` anymore; apps point at
  local Convex `127.0.0.1:3210`.
- Git: 5 commits on `main`, pushed to **private** repo. Global pre-commit/pre-push hooks
  present; e2e/unit gate fails at Phase 0 (no backend) so foundation pushes used the hook's
  sanctioned `.skip-global-hooks`. Secret scan verified clean each time.
- NOT done by design: live Convex data (owner provisions local backend during validation);
  schema unification + prod-export seeding are Phase 2.
- Outstanding tech debt noticed (already in plan): SHA-256 passwords (F4), debug console.logs,
  >500-line files, Svelte `state_referenced_locally` warnings in web-site UI components.

## Phases 1–9
See openspec/changes/establish-unified-platform/tasks.md — executed one phase at a
time, each gated on owner localhost validation.

## Review
_(filled in at end of each phase)_
