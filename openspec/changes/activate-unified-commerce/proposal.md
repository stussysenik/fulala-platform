## Why

`establish-unified-platform` built the *foundation* — a headless `@fulala/domain` core (Phase 1, 34 tests green) and a canonical Convex backend with a schema, auth, orders, and a green headless contract check (Phase 2). But a foundation is not a working product, and a ground-truth audit of the running code (2026-06-17) shows the three things an owner actually looks at are **not wired end-to-end on the canonical backend**:

1. **Menu shows blank.** The unified `menu.ts` queries are correct, but `seed.ts seedAll` inserts items with a hardcoded `imageUrl: "/images/..."` string and **never sets `mediaId`**, so `resolveMediaUrl` returns `null` for every item — text renders, images don't (the deferred F2 attach step was never executed). Worse, both apps' `.env.local` still point at the **transitional** deployment (`anonymous:anonymous-web-site`), not the canonical `packages/backend`, and web-site's own legacy menu query filters on a `category` string field that the schema doesn't have (it's `categoryId`), returning empty.

2. **QR services are only half-present.** The complete QR suite (generate, bulk-generate, rotate, deactivate, scan-tracking, stats) exists **only** in transitional `apps/web-site/convex/qrCodes.ts`. The canonical backend has **no `qrCodes.ts` module at all** — the `qrCodes` table is orphaned, and the admin `/admin/qr-codes` page calls `api.qrCodes.*` functions that do not exist on the unified backend. The `tableSessions` table exists in the schema but has **zero mutations or queries anywhere**, so the spec's core security guarantee — "a scan opens a table-scoped session" — is unimplemented: the order landing page creates orders directly off a `tableId` with no session gate.

3. **Payments do not exist.** `payments` is a schema table with **zero backing functions**. There is no provider interface, no stub provider, no capture, no idempotency use, no reconciliation. `@fulala/domain` models settlement only as an atomic `settled` boolean flag (no payment machine). The pay buttons on the order page have **no click handlers**. `settleOrder` flips two flags; the Phase-2 contract check "passes" by calling it directly, bypassing payment entirely.

We are closing these three gaps now — on the canonical backend, localhost-only — so that "scan a table QR → see the menu with photos → order → pay via QR (stub) → it shows up paid on a staff board" is a real, demonstrable loop instead of a foundation waiting on it.

## What Changes

- **NEW** `menu-display` capability made real on the canonical backend: seed attaches images as Convex storage blobs from `/images` (closing F2) so `resolveMediaUrl` returns signed URLs; both apps re-pointed at `packages/backend`; web-site's broken legacy menu query retired in favour of the unified `api.menu.*` contract.
- **NEW** `qrCodes` + `tableSessions` function modules on the **canonical** backend, porting the proven transitional QR logic (generate / bulk / rotate / deactivate / scan-tracking / stats) and **fixing** rotation to preserve scan history per spec, then implementing the missing table-session lifecycle (`@fulala/domain tableSessionMachine`) so a scan opens a table-scoped session and inactive/rotated codes refuse ordering.
- **NEW** `online-payments` brought from schema-stub to a working **stub-provider** flow: a provider-agnostic interface, a deterministic localhost stub (authorize → capture → refund), idempotent capture keyed on `idempotencyKey`, and order/payment reconciliation that drives the existing `settled` gate — so order completion is gated by a *real* (stubbed) capture, not a bare flag.
- **MODIFIED (canonicalization)** Order checkout records the settlement path (`pay-via-QR` vs `pay-at-counter`) and routes pay-via-QR through `capturePayment`; the order page's dead pay buttons are wired; `settleOrder` becomes an internal step of capture rather than a public shortcut.
- **MODIFIED (verification)** The headless contract check is upgraded to exercise a real stub capture (create → submit → choose pay-via-QR → capture → reconcile → complete) instead of calling `settleOrder` directly.
- **MODIFIED (apps)** Both SvelteKit apps consume the unified backend and shared `@fulala/domain`; app-local order/VAT/QR logic on the transitional backend is retired within the monorepo (live deployments untouched).

## Capabilities

### New Capabilities
- `menu-display`: Menu (categories, items, options, prices in haléř, **images**) served from the canonical backend with on-read signed URLs, consumed by both apps; deterministic seed that actually attaches blobs.
- `table-sessions`: Table-scoped ordering session lifecycle (`idle → active → closed`, idempotent re-scan) on the canonical backend, gating all dine-in ordering.

### Modified Capabilities
- `qr-provisioning`: The Phase-4 spec's requirements implemented on the **canonical** backend (not the transitional app), with rotation fixed to retain scan history and deactivation/rotation enforced through the session gate.
- `online-payments`: The Phase-6 spec's requirements implemented as a working stub-provider flow on localhost, with idempotent capture and order reconciliation.

## Impact

- **Code**: New `packages/backend/convex/qrCodes.ts`, `tableSessions.ts`, `payments.ts`, and `lib/payments/` (provider interface + stub); updated `seed.ts` (blob attach), `orders.ts` (capture integration), `contractCheck.ts`. App changes: `apps/*/.env.local` re-pointed; web-site menu/QR/order pages and admin QR page re-bound to `api.*` on the unified backend; transitional `apps/web-site/convex/{qrCodes,...}` retired within the repo. New domain unit + integration coverage.
- **Data**: Local/dev Convex only. Seed now writes image blobs into local storage. No read from or write to any production deployment (`jovial-perch-285`, `cheery-setter-27`). The separate preserve-everything legacy import (`establish-unified-platform` Phase 2.5) is **not** part of this change.
- **Dependencies**: No new runtime deps required for the stub path (`effect` already planned in `establish-unified-platform`; stub uses typed `Result`-style returns, Effect.ts optional and isolated to the provider edge). `qrcode` already present for client rendering.
- **Deployment / environments**: **Localhost-only**, behind the same hard gate — no `vercel deploy`, no `convex deploy`, no `backup:prod`. Owner validates in-browser before anything proceeds.
- **Risk**: Bounded by porting *proven* transitional QR code rather than inventing it, and by a stub payment provider with no external IO. The riskiest edit is the seed image attach (touches storage) and the app re-point (could blank both apps if the canonical deployment isn't seeded) — both are localhost, reversible, and verified before the owner gate.
- **Relationship to `establish-unified-platform`**: This change implements and sharpens that change's Phases 3, 4, and 6 with ground-truth deltas; it does not supersede its Phases 5, 7, 8, 9.
