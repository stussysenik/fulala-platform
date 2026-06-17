# todo — establish-unified-platform

> Source of truth for execution. Localhost-only. No production deploys.
> HARD GATE: localhost must be validated by the owner before any phase beyond 0.

## Session — Hero identity + ⌘K dev launcher + local-dev stabilization
> OpenSpec: `openspec/changes/hero-identity-and-dev-launcher/` (presentation + DX only; no data model, no prod).

```mermaid
mindmap
  root((This session))
    Hero brand voice
      WDXL Lubrifont JP N
      --font-display token
    CTA delight
      MenuBubble dumpling+chopsticks
      StoryBubble watering can+sprout
      pathLength draw + reduced-motion
    Cmd+K launcher
      DevToggle DEV-gated
      full suite + live-ops deep links
      orders ?status deep-link
    Local-dev fix
      vite strictPort 5181/5180
      Convex URL -> local 127.0.0.1:3210
      iframe -> IPv4 5180
```

- [x] Hero font WDXL Lubrifont JP N (verified loaded, measured vs fallback)
- [x] MenuBubble + StoryBubble hand-inked outline animations (hover-verified)
- [x] ⌘K DevToggle (DEV-gated) + live-ops deep links + `orders ?status`
- [x] Stabilize ports (strictPort) + repoint dead Convex tunnel → local
- [x] Bubble fills → white (owner note); confirmed body bg already #FFFFFF
- [x] Confirm `/`, `/menu`, `/admin/login` = 200; no secrets staged for push
- [ ] OWNER: visually validate at `http://127.0.0.1:5181` (fresh tab, not :5176)
- [ ] OWNER: per-page responsive pass (flagged, not audited this session)
- [ ] FUTURE (separate change): DuckDB accounting / CZ-law, typed event-sync loop, order types, QR scanner/diagnostics

### Review
- Root cause of the "everything's broken / 500" feeling was **environment, not the new code**: web-site's vite port (5175) collided and drifted onto an unrelated project's `:5176` (so `localhost:5176` served the wrong app → 404/500), web-menu never bound `:5180` (empty `/menu` iframe), and `PUBLIC_CONVEX_URL` pointed at an expired Cloudflare tunnel (→ Convex/admin failures). All fixed via strictPort + local Convex URL. New code (font, bubbles, ⌘K, orders `?status`) is scoped/additive and type-checks clean; the only app-wide addition (DevToggle) is DEV-gated and verified non-breaking.
- Pre-existing `svelte-check` errors remain in `admin/reservations` & `admin/tables` (`bind:` on non-bindable props) — not introduced here; routes still return 200 but should be fixed in a separate pass.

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

---

# ACTIVE SLICE — centralize self-order + staff board onto the ONE backend

**North star (owner):** collapse the 3 Convex backends → 1 (`packages/backend`, the domain-driven
canonical one) so the stack is lean enough to lift to Convex Cloud at launch. Both apps become thin
clients. Staff live-orders is free via Convex `useQuery` (no rxjs).

**Why nothing runs today:** web-site UI calls `apps/web-site/convex`, web-menu UI calls
`apps/web-menu/convex`, but both browsers connect to `:3210` = the canonical backend →
`FunctionPathNotFound` socket loop. Fix = make every UI call the canonical backend's functions.

**Slice goal:** web-site self-order (`/order/[tableCode]`) → staff live board (`/admin/orders`)
running entirely on `packages/backend`, verified end-to-end in the browser. Then replicate to
web-menu and delete the shadow backends.

### Done already
- [x] Diagnose `/order` dark screen → missing `settings.getOrderingEnabled` + socket loop on missing `layouts`/menu funcs
- [x] Add `getOrderingEnabled` query + `setOrderingEnabled` toggle to canonical `settings.ts`; seed `ordering-enabled=true`
- [x] Map the 3-backend fragmentation + canonical exports

### Phase 1 — Backend (packages/backend)
- [ ] `orders.placeOrder` mutation: `{ tableId?, sessionId?, items:[{menuItemId, quantity, selectedOptions?, notes?}], customerName?, customerPhone?, notes? }` → `createOrder`→`addItem`×N→`submitOrder`; server-authoritative prices + VAT 12%; returns `{ orderId, orderNumber, total }`
- [ ] `orders.getStats` query for staff header (today / active / completed / revenue + badge counts) — or confirm `listBoard` carries it
- [ ] Confirm `menu.listMenu`/`listCategories` field shapes (id, name, price in Cents, categoryId)

### Phase 2 — Wiring (web-site → canonical API)
- [ ] Repoint web-site to canonical generated API (swap `$convex` alias → `packages/backend/convex`, or add `@fulala/backend` dep). Keep `PUBLIC_CONVEX_URL=:3210`
- [ ] Ensure only the canonical `convex dev` drives `:3210`

### Phase 3 — Frontend adaptation (web-site)
- [ ] `/order/[tableCode]`: `menu.list`→`listMenu`, `categories.list`→`listCategories`, `orders.create`→`orders.placeOrder`; render price from Cents; keep `qrCodes.getByCode`/`recordScan`
- [ ] `/admin/orders`: `orders.list`→`listBoard`, `orders.getStats`→`getStats`, `orders.updateStatus`→`transitionOrder`; map status labels to canonical `orderMachine` states

### Phase 4 — Verify (no "done" without this)
- [ ] Browser: QR → `/order/[tableCode]`, add items, checkout → order created
- [ ] Staff `/admin/orders` shows it live; advancing status updates in real-time across tabs
- [ ] `pnpm -w run build` green; capture lesson if anything bit us

### Later (separate passes)
- [ ] web-menu `/order`: port `layouts.getActiveLayout` + `displayLayouts` into canonical; wire web-menu
- [ ] Delete `apps/web-site/convex` + `apps/web-menu/convex`; single seed; docs
- [ ] Tutorial doc comments across the order flow (Convex reactivity, SRS-style)

### Slice Review (2026-06-17)
DONE + browser-verified end-to-end (placed ORD-8 through the UI on the canonical backend):
- `orders.placeOrder` (one-txn create→add→submit, server-authoritative price/options, VAT 12%) + `orders.getStats`
- `settings.getOrderingEnabled`/`setOrderingEnabled` + seed flag
- Pre-order: `orders.scheduledFor` (schema + arg + ≥15-min guard) — verified reject@5min / accept@30min
- `web-site` `/order` page on canonical: live menu (getFullMenu), cart w/ server-validated options, **multi-step
  checkout** (pre-order time chips, pay-online/at-counter, tip), confirmation; bolt-style SVG motion + reduced-motion
- Nav `OBJEDNAT` (cs/en/zh) between MENU & REZERVACE; `$canonical` alias + widened `fs.allow`
- `pnpm -w run build` green (cross-package alias resolves at build, not just dev)

HANDOFF → **`openspec/changes/self-order-experience/`** (proposal + tasks + design + spec). Gemini finishes the
`(G)` tasks: payment capture wiring, opening-hours guard, rebind `/order/[tableCode]` + `/admin/orders` to canonical,
full-menu seed, retire shadow backends, web-menu layouts port, motion/a11y polish.
PAYMENT SEAM is marked inline in `apps/web-site/src/routes/order/+page.svelte` (`placeOrder()`).
