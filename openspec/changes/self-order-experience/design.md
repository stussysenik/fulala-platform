# Design — self-order-experience

> Technical decisions for the consumer self-order surface and the centralization it rides on. Reading order: this file → `tasks.md` (the `(G)` items) → `specs/self-order/spec.md`.

## Context

Three Convex backends exist; `packages/backend` is canonical (domain-driven: `@fulala/domain` Cents money, VAT 12% inclusive, `orderMachine` lifecycle with optimistic concurrency, normalized `orders` + `orderItems`). The shadow backends (`apps/web-site/convex`, `apps/web-menu/convex`) are parallel/legacy and being retired. The customer order surface is the front half of the loop whose back half (`payments`, `tableSessions`, `menu-display`) is specified in `activate-unified-commerce`.

```mermaid
flowchart LR
    G[Guest] -->|browse| M[menu.getFullMenu]
    G -->|cart + options| V[validateSelections - domain]
    G -->|pre-order time| S[scheduledFor >= now+15m]
    G -->|checkout| P[orders.placeOrder]
    P -->|pay online| C[payments.capturePayment - stub]
    P -->|pay at counter| D[settlement = pay-at-counter]
    C --> B[(orders settled)]
    D --> B
    B -->|real-time useQuery| K[Staff board /admin/orders]
```

## Decisions

### 1. One-shot `placeOrder` vs the granular create→add→submit path
The canonical backend exposes the granular path (`createOrder` → `addItem`×N → `submitOrder`) for stateful carts (staff terminal, native). For a web guest who commits a whole cart at once, that's three round-trips and a client-held `orderId`/`stateVersion`. **Decision:** add `placeOrder` — a single transaction that inlines create + per-line insert + recompute + submit. It is **server-authoritative**: it re-reads each `menuItem` for price (haléř) and re-runs `validateSelections(item.optionGroups, selectedOptions)`; the client cannot set a price or skip a required option. The granular mutations remain for live carts. *(Built.)*

### 2. Pre-order = an optional `scheduledFor` timestamp, not a new state
A pre-order is an ordinary submitted order with a target fulfilment time. **Decision:** add `scheduledFor: v.optional(v.number())` (epoch ms). `placeOrder` validates `scheduledFor >= now + 15*60_000` and within opening hours. The `orderMachine` is unchanged — a scheduled order still flows `submitted → … → ready`; the kitchen just works it relative to `scheduledFor`. The board sorts by `scheduledFor ?? createdAt`. This avoids a parallel "scheduled" lifecycle and keeps the domain machine intact. Opening hours live in `settings` (`opening-hours` key) so they are configured once, like VAT.

### 3. Payment seam — the frontend never knows the provider
Per `activate-unified-commerce/online-payments`, payment is a provider-agnostic interface with a localhost stub (`packages/backend/convex/lib/payments/`). **Decision:** the payment step UI emits an *intent* (`{ orderId, method: 'online' | 'counter', tipCents }`) and calls `payments.capturePayment` for `online` (idempotency key = `orderId`) or records `pay-at-counter` for `counter`. The UI imports no gateway SDK and renders no card fields for the stub — a single "Pay" action plus a clearly-labelled stub notice. When a real gateway lands, only the adapter behind `capturePayment` changes; the order page, the board, and reconciliation are untouched (the spec's "provider seam is the only thing that changes" scenario). Tip is carried as `tipCents` and added to the captured amount; it is **not** a menu line.

### 4. Centralization is a strangler, not a big-bang
**Decision:** new surfaces (`/order`, later the board) call canonical via the `$canonical` Svelte alias (`packages/backend/convex`); `vite.config.ts` `fs.allow` is widened to the backend so dev resolves across the monorepo. The Convex client already targets `:3210` (canonical) — only the `api` object (function refs) differs per import. Existing shadow-bound pages keep working until each is individually re-bound and verified; the shadow `convex/` folders are deleted only when grep shows no remaining importers. This bounds blast radius to one surface at a time.

### 5. Money + display
DB is integer haléř; the UI divides by 100 only at render (`czk(cents) = (cents/100).toLocaleString('cs-CZ') + ' Kč'`). VAT is inclusive 12% from the single `settings` source — `placeOrder` recomputes totals via `@fulala/domain computeTotals`, never trusting client subtotals.

### 6. Motion — bolt-style, reduced-motion-safe
Inline SVG + CSS/Svelte transitions only (no animation library dep). An animated hero mark, add-to-cart fly-to-cart, a spring on the cart drawer, and a success animation on confirmation. Everything is wrapped so `@media (prefers-reduced-motion: reduce)` collapses transforms to instant. Keep it tasteful and fast (≤ 250ms), matching the existing `StoryBubble`/hero SVG work already in the repo.

## Risks & mitigations
- **App re-point blanks a surface** if canonical isn't seeded → mitigated: enrich seed (Task E) and verify menu renders before re-binding the QR/board pages.
- **Status-label mismatch** (shadow `pending` vs canonical `submitted`) → the board re-bind must map labels explicitly; covered in Task D acceptance.
- **Scheduled-order clutter on the board** → sort by fulfilment time and visually separate "later" orders; Task B.
- **Double capture** → idempotency key = `orderId`, enforced by the existing stub (spec "Duplicate capture is a no-op").

## Open questions (for the owner / Gemini)
- Opening hours source of truth — a `settings` key now; a richer weekly schedule later?
- Pre-order max horizon (e.g. same-day only vs N days) — default same-day, ≥ 15 min.
- Real gateway target — Comgate (CZ-native, mentioned in transitional stubs) vs Stripe — decided when the stub is replaced.
