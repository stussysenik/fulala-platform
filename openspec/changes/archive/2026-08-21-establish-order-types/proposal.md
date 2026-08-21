## Why

Today `apps/web-menu` knows exactly one way an order can exist: a guest at a table, scanning
a QR, eating there, paying now or at the counter. `customerOrders` has `tableNumber`,
`tableId`, and a `source` of `qr | staff | online` — but nothing that says *what kind of
order this is*, and nothing that says *when it must be ready*. Every order is implicitly due
immediately.

That single assumption blocks all four remaining features at once. A preorder for 18:30
cannot be held back from the kitchen. A frozen-dumpling sale has no place to record that it
is limited by stock rather than by prep. A delivery has nowhere to put an address or a
travel allowance. And a second payment rail (Qerko) has nowhere to live, because payment is
modelled as a single flat set of `payment*` columns on the order rather than as settled
money against a bill.

This change lays the spine that all of them share, and nothing else. No new guest surface
ships here — the existing dine-in flow keeps working, unchanged, expressed in the new
vocabulary.

## What Changes

- **NEW `order-types`** — `orderType: dine_in | preorder | delivery | retail` on every
  order, plus `fulfilment: eat_in | takeaway`, plus `dueAt`. Existing orders backfill to
  `dine_in` / `eat_in` / `dueAt = createdAt`. `orderType` decides which fields are required
  and which lifecycle states may be skipped; it never forks the lifecycle itself.
- **MODIFIED `order-orchestration`** — the state machine becomes a function of `orderType`:
  one shared map of allowed transitions, with a per-type set of states that may be skipped
  (`retail` never enters `preparing`; `delivery` gains a handoff before it is served). The
  KDS reads by `dueAt`, not by `createdAt`, and holds anything not yet due.
- **MODIFIED `online-payments`** — payments become a list of settled tenders against the
  order, not four columns describing one card. `tender: stripe | qerko | cash`, an amount, a
  reference, and a timestamp. `paymentStatus` stays as the derived projection so nothing
  downstream breaks. Split payment falls out for free and is not built here.
- **Capacity primitive** — a server-side `assertCapacity` seam that a later change fills in
  per type (slot capacity for preorder, stock for retail, radius for delivery). Ships here
  as the seam plus the 86'd-item check that already has a real caller.

## Impact

- Affected specs: `order-types` (new), `order-orchestration`, `online-payments`
- Affected code: `convex/schema.ts`, `convex/orders.ts`, `convex/kds.ts`,
  `convex/payments.ts`, `convex/paymentState.ts`, `src/lib/domain/orderStateMachine.ts`,
  `src/lib/domain/ledger.ts` (new action kinds)
- Migration: additive columns with backfill; no table reshape, no data loss, deployable
  while the restaurant is open.
- Depends on: nothing. **Every other ordering change depends on this one.**
