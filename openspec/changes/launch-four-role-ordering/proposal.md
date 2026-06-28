## Why

`apps/web-menu` is the platform: it already has the full ordering loop (guest QR
order, staff entry, live KDS board), Stripe pay-at-table (Phase 4), order analytics,
the append-only `orderLedger`, and a production-ready **visual TV template editor**
(`SectionComposer` → data-driven `/tv-*` pages). Its Convex deployment
`dev:fleet-corgi-5` is the canonical single source of truth.

Three things block shipping it to production as a real four-role system:

1. **No authorization exists.** Every Convex admin mutation is callable by anyone and
   `/admin/*` has no route guard (`auth.ts:176`, `schema.ts:550` — roles are stored
   but never enforced). Only `owner/manager/staff` exist; there is no `waiter` or
   `kitchen` role. This is the #1 production blocker, not a polish item.
2. **The backend is still split.** `apps/web-site` reads its own old deployment
   (`local:…_site`, `:3214`), so its admin shows no canonical data. Its commerce admin
   pages (orders/tables/qr/menu/categories/floor-plan) and its guest `/order/[tableCode]`
   **duplicate** surfaces web-menu already owns — they should be retired, not rebuilt.
3. **Payments and the order lifecycle are incomplete.** No refund path, no cash /
   pay-at-counter mode, and the order state machine mismatches the schema
   (`orderStateMachine.ts` ↔ `customerOrders.status`/`kdsStatus`); cancellation is missing.

We finish all three now so the consolidated platform can deploy to Vercel + Convex
prod, with every past state recoverable (Vercel preview deployments per push; the app's
own `displayVersions` + `orderLedger` version history).

## What Changes

- **NEW `access-control`** — four-role model enforced server-side: anonymous **customer**
  (QR/session principal, no login), **waiter**, **kitchen**, and admin tiers
  (**manager/owner**). Role guards on every mutating function; SvelteKit route guards
  on `/admin/*`; kitchen restricted to the board.
- **MODIFIED `order-orchestration`** — reconcile the lifecycle to one enforced state
  machine over the ledger, validate transitions in mutations, and add `cancelOrder`.
- **MODIFIED `online-payments`** — add `refundOrder` (Stripe + idempotent ledger event),
  a `paymentMethod` (`card | cash | pending`), and a pay-at-counter vs pay-via-QR
  distinction recorded on the order.
- **MODIFIED `unified-backend`** — repoint `apps/web-site` at canonical `fleet-corgi-5`;
  **retire** web-site's duplicate commerce admin + guest order flow; web-site becomes
  **marketing + CMS** (story/gallery/media/reservations) only, reading canonical data.
  Old `:3214` deployment kept intact as a recoverable snapshot until verified.
- **NEW (deploy)** — link the monorepo to a new isolated Vercel project; promote
  `fulala-platform-menu` to a Convex **prod** deployment; never touch the live
  `fulala-public`/`fulala-live-menu` projects.

## Capabilities

### New
- `access-control`: four-role authorization model, server-side enforcement, route guards.

### Modified
- `order-orchestration`: one enforced lifecycle + cancellation over the canonical ledger.
- `online-payments`: refunds, payment methods, pay-context (counter vs QR).
- `unified-backend`: web-site consolidated onto canonical; single commerce admin; web-site reduced to marketing+CMS.

## Out of scope (explicitly deferred)

- **Rebuilding the TV editor in Lit** — the Svelte `SectionComposer` already delivers
  visual preview + edit + publish + version history; a Lit rewrite adds no capability.
  An *embeddable* `<tv-display>` Lit widget remains a possible future additive change.
- **Waiter real-time "ready" call-bell** signal (follow-up).
- **`packages/backend` / `@fulala/domain` extraction** (existing change L.2).

See `design.md` for the load-bearing decisions (role model, state-machine
reconciliation, consolidation-by-retirement, payment model, deploy/history).
