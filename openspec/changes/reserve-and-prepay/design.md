# Design — reserve-and-prepay

The combined reserve+prepay flow is the first Fulala path that binds three subsystems
(order, reservation, payment) into one guest action. The design problems are: **shared
availability** (preorder and reservation must not overcommit the same kitchen/table
capacity), **failure-atomic binding** (no money without a table, no table without money),
and **one truth readable by both machines and humans**. The device surface (Expo guest
shell vs. Svelte web) is an adapter concern and does not touch any of these.

## 1. Single source of capacity

Both a prepaid preorder and a reserved table consume the same two finite things: **kitchen
capacity** (items/orders per slot) and **table capacity** (seats per slot). The rule is one
function, one place:

```
src/lib/domain/slots.ts        ← pure, no Convex. THE capacity core.
   remainingKitchen(slot, committedOrders, cfg)
   remainingTables(slot, committedReservations, tableInventory, cfg)
   calendarForRange(start, end, cfg, committed)   ← human-readable projection
```

`open-preorder-pickup` already introduces `slots.ts` for the kitchen half. This change
*extends* it with the table half and the calendar projection — same module, same tests,
no second implementation. `convex/slots.ts` (queries) and the binding mutation both call
this module, so a preorder and a reservation can never double-book because they run the
same check. **One truth.**

## 2. Failure-atomic binding

The naive order ("reserve table → create order → take payment") leaves three windows where a
failure strands a half-state (a held table with no money, a paid order with no table). The
binding is therefore **one Convex mutation, one transaction**, in this order:

```
assertCapacity(slot, party, items)   ← re-checks inside the tx; throws = whole thing aborts
createReservation(...)               ← status "held" (not yet confirmed)
createOrder(orderType="preorder", boundReservationId, ...)
createPaymentIntent(orderId)         ← Stripe; client_secret returned to guest
-- guest confirms payment (client-side Stripe confirm) --
webhook payment_intent.succeeded → markPaid + confirmReservation
```

Key consequences of this shape:
- The reservation starts **held**, not confirmed. It becomes `confirmed` only when the
  webhook settles the payment. A held reservation that never pays is released by a
  time-to-live job (`heldAt` + configured window) — it does not sit in "confirmed" limbo.
- Because the reservation and order are written in the *same* mutation, a payment failure
  after they are written is compensated by the release job; a capacity failure *before*
  they are written aborts everything. Either way, no half-state survives.
- The ledger records `reserved` (held), `paid`, and `confirmed` as separate events, so the
  money and the table are independently auditable — the fold never conflates them.

## 3. The calendar is a projection, not a store

The calendar schedule the guest and the planner read is derived on read from slots +
committed orders + committed reservations. There is no `calendar` table; storing one would
be a second source of truth and would drift. `calendarForRange` pure function → Svelte
`/reserve` picker and the staff planner both render it. Same function, two surfaces.

## 4. Qerko on a reserved order

`add-qerko-tender` currently scopes Qerko to counter/collection dine-in. A reserved eat-in
order is still a `dine_in` order with a table binding, so the Qerko rail settles it the
same way — the callback writes `tender: "qerko"` and the binding mutation confirms the
reservation. The tender law (kitchen/board/ledger never branch on tender) is unchanged;
this change only adds Qerko as a payable option on the reserve flow's payment step.

## 5. Device surface = adapter, domain = shared

The QR→order→pay domain lives in Convex + pure `src/lib/domain/*`. The *surface* is an
adapter: today Svelte (`/t/[table]`, `/reserve`); the Expo guest shell (decision B) is a
second adapter over the same domain. The cross-device E2E harness therefore tests the
**domain flow once** (one truth) and the **surface states per form factor** (phone /
tablet / desktop visual transitions). This is why the spec has a `cross-device-checkout`
capability separate from `reservation`: one proves the system, the other proves the pixels.

## 6. One truth, two readings (spec ↔ MDX)

The OpenSpec requirement is the machine-readable source of truth. The MDX `DOCS/` tree is
the human-readable *projection* of the same truth — written for a product person or a
restaurant owner, in the direct, example-led style of Stripe's docs and Ruby's guides.
Every requirement in the spec has a matching MDX page; nothing is documented in MDX that
is not in the spec. When the spec changes, the MDX is regenerated/checked, not hand-edited
into disagreement.
