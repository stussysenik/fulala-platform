# QR Tables, Locked Table Identity & Prepayment — Design

**Date:** 2026-06-19
**App:** `apps/web-menu` (SvelteKit 5 + Convex)
**Status:** Awaiting owner review

---

## Context

Today a customer's table is a **free-text field**: `tableNumber` is a writable string in
`src/lib/stores/order.ts` (session storage), set via a modal `<input>` on
`src/routes/order/+page.svelte`, and saved as `customerOrders.tableNumber: v.optional(v.string())`.
Anyone can type anything (or nothing), so table tracking is unreliable. There is **no payment
system** — `customerOrders.status` is only `active | submitted | completed`, and there is no QR
code library installed.

This change delivers one connected system:

1. **Fixed tables** — a managed registry of real tables, no more free-text.
2. **QR per table** — scanning a table's code opens the order page **locked** to that table.
3. **Tracking** — every order is tied to a concrete table; admin can view/filter by table.
4. **Prepayment** — the customer **pays before** the order reaches the kitchen; an order is only
   accepted once payment is confirmed by the provider's webhook (we rely on it for money).
5. **Printable, verified QR sheet** — an admin print layout, with two codes physically printed and
   scan-verified end-to-end as the acceptance gate.

### Assumptions (override here in one place)

- **A1 — Payment provider: Stripe.** Chosen for reliable webhooks, hosted Checkout (PCI handled by
  Stripe), and broad availability. If the restaurant's region/bank needs a different provider, we
  keep the payment layer behind an adapter interface so only one module changes.
- **A2 — Currency** comes from the existing currency/theme config; the payment amount is the order
  `total` in that currency's minor units.
- **A3 — Hosted Checkout** (redirect to Stripe Checkout) rather than embedded card fields — fastest
  to ship safely, no PCI scope on us.
- **A4 — QR encodes an opaque token**, not the raw table number, so codes can't be guessed/spoofed
  and can be rotated if a printout leaks.
- **A5 — Single restaurant/deployment** (one Convex deployment, one Stripe account). Multi-tenant is
  out of scope.

---

## End-to-end flow (M01)

```mermaid
flowchart TD
    A[Customer scans table QR] --> B["/order?t=token"]
    B --> C{Token valid?}
    C -->|No| Z[Show 'invalid table' + ask staff]
    C -->|Yes| D[Resolve token -> table, lock table identity]
    D --> E[Browse menu, build cart - status: active]
    E --> F[Tap 'Pay & send order']
    F --> G[Server creates Stripe Checkout for order.total]
    G --> H[Redirect to Stripe hosted Checkout]
    H --> I{Payment result}
    I -->|Cancelled| E
    I -->|Paid| J[Return to /order/success]
    H -.webhook.-> K[Stripe -> Convex httpAction]
    K --> L{Signature + idempotency OK?}
    L -->|No| M[Reject, log]
    L -->|Yes| N[Mark order paid, set paidAt, amountPaid]
    N --> O[Order enters kitchen queue - status: paid]
    O --> P[Staff progresses: in_progress -> completed]
    J --> Q[Customer sees confirmation + table + total]
```

> The kitchen **never** sees an order until the webhook confirms payment. The browser redirect
> (`/order/success`) is treated as a hint only; the webhook is the source of truth for money.

---

## Data model

### New table: `tables`
```ts
tables: defineTable({
  label: v.string(),            // human label, e.g. "12" or "Patio 3"
  token: v.string(),            // opaque slug embedded in the QR URL (e.g. "t_9fk2za")
  seats: v.optional(v.number()),
  area: v.optional(v.string()), // "indoor" | "patio" | ...
  active: v.boolean(),          // soft-disable without deleting history
  createdAt: v.number(),
})
  .index("by_token", ["token"])
  .index("by_active", ["active"]),
```

### `customerOrders` — additions
```ts
// status union extended:
status: v.union(
  v.literal("active"),            // cart being built (pre-payment)
  v.literal("awaiting_payment"),  // checkout opened, not yet confirmed
  v.literal("paid"),              // webhook confirmed -> visible to kitchen
  v.literal("in_progress"),       // kitchen working
  v.literal("completed"),
  v.literal("payment_failed"),
  v.literal("cancelled"),
),
// new fields:
tableId: v.optional(v.id("tables")),   // replaces reliance on free-text tableNumber
tableLabel: v.optional(v.string()),    // denormalized snapshot for history/printing
paymentStatus: v.optional(v.union(
  v.literal("unpaid"), v.literal("processing"),
  v.literal("paid"), v.literal("failed"), v.literal("refunded"),
)),
paymentProvider: v.optional(v.string()),        // "stripe"
paymentRef: v.optional(v.string()),             // Stripe Checkout Session / PaymentIntent id
amountPaid: v.optional(v.number()),             // minor units, from webhook
paidAt: v.optional(v.number()),
```
`tableNumber` is **kept** (back-compat for existing rows) but the UI stops writing free text to it;
new orders carry `tableId` + `tableLabel`. Add index `.index("by_table", ["tableId"])`.

### Order lifecycle (states)
`active → awaiting_payment → paid → in_progress → completed`, with `awaiting_payment → payment_failed`
(retryable back to `active`) and `active/awaiting_payment → cancelled`.

---

## Components & modules

**Backend (Convex)**
- `convex/tables.ts` — `listTables`, `createTable`, `updateTable`, `setActive`, `getByToken`,
  `rotateToken`. Token generation server-side (no `Math.random` in restricted contexts — use a
  Convex-side id generator / crypto).
- `convex/payments.ts` — `createCheckout` (action: builds Stripe Checkout Session for an order's
  total, returns redirect URL), plus internal mutations `markPaid`, `markFailed`.
- `convex/http.ts` — `httpAction` webhook endpoint `/stripe/webhook`: verify signature, dedupe by
  event id (idempotency), call `markPaid` / `markFailed`.
- `convex/orders.ts` — extend `createOrder`/queries to use `tableId`; add `getOrdersByTable`,
  `kitchenQueue` (status in `paid | in_progress`).

**Frontend (SvelteKit)**
- `src/routes/order/+page.ts` (or layout load) — read `?t=token`, resolve to table, **lock** it;
  no token → guarded screen prompting staff. Remove the free-text table modal.
- `src/lib/stores/order.ts` — replace free-text `tableNumber` writable with a derived, read-only
  `table` (`{ id, label }`) sourced from the resolved token; keep cart logic intact.
- `src/routes/order/+page.svelte` — table shown as a **read-only badge**; primary CTA becomes
  **"Pay & send order"** → calls `createCheckout` → redirect.
- `src/routes/order/success/+page.svelte` — post-payment confirmation (table, items, total,
  "kitchen has your order"). Polls order status until `paid` for reassurance.
- `src/lib/components/qr/QrCode.svelte` — render a QR for a given URL (lib: `qrcode` or
  `@svelte-put/qr`; pick one with SSR-safe output).
- `src/routes/admin/tables/+page.svelte` — CRUD tables, view each QR, rotate token.
- `src/routes/admin/tables/print/+page.svelte` — **print layout**: grid of cards, each with table
  label + QR + restaurant name, sized for clean A4 printing (CSS `@media print`), good positioning
  (consistent margins, no page-break splits mid-card).
- Admin orders view — add table column/filter; kitchen queue shows only paid orders.

---

## Payment integrity (the part we rely on)

- **Webhook is source of truth.** Order becomes `paid` only from the verified Stripe webhook, never
  from the browser redirect.
- **Signature verification** on every webhook with the Stripe signing secret.
- **Idempotency** — store processed Stripe event ids; ignore duplicates (Stripe retries).
- **Amount check** — confirm the paid amount matches the order `total`; mismatch → flag, don't fulfil.
- **No client-set prices** — `createCheckout` recomputes the total server-side from the order's items,
  never trusts a client-supplied amount.
- **Secrets** — `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` as Convex env vars; publishable key for
  client. Documented in `docs/DEPLOYMENT.md`.

## Error handling

- Invalid/disabled/missing token → friendly "ask a staff member" screen, no checkout.
- Checkout creation failure → inline error, cart preserved, retry.
- Payment cancelled → return to cart unchanged.
- Webhook failure/late → order stays `awaiting_payment`; success page keeps polling; admin can see
  stuck orders and reconcile.
- Empty cart → CTA disabled.

## Testing & the acceptance gate

- **Unit:** token resolution, server-side total recompute, webhook signature + idempotency + amount
  check, state transitions.
- **E2E (Playwright):** scan-URL → locked table → build cart → checkout (Stripe test mode) → webhook
  (simulated) → order shows `paid` in admin keyed to the right table.
- **Physical verification (definition of done):** print the admin QR sheet, scan **two different
  tables' codes** with a real phone, confirm each opens `/order` locked to the correct table and a
  test-mode prepayment completes and lands on the kitchen queue tagged to that table.

## Out of scope

Multi-restaurant tenancy; split bills / per-seat ordering; tipping; refunds UI (manual via Stripe
dashboard for now); loyalty.

## Rollout

1. Tables registry + admin CRUD + QR render.
2. Print layout + scan-verify two codes.
3. Lock order page to token; remove free-text input.
4. Stripe Checkout + webhook + paid-gated kitchen queue.
5. Admin tracking by table + kitchen queue.
6. Full E2E + physical two-code verification.
