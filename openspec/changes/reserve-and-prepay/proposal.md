## Why

A guest who wants dumplings at 18:30 and a table to eat them at has, today, no single
path. They can *preorder* (`open-preorder-pickup`) and collect at the counter, or a member
of staff can *reserve* a table for them over the phone — two tools, two conversations, and
the food and the table are never promised together. The guest who wants the thing done in
one go — "I'll be there at 18:30, table for two, and the food is ready when I sit" — is the
guest Fulala currently makes do the most work.

`reserve-and-prepay` closes that with one flow that is also the spine's stiffest test: it
is the first path that binds an **order** (money, kitchen, ledger), a **reservation**
(table, time, party), and a **payment** into a single, failure-atomic transaction. If any
leg fails, none of them commit — the restaurant never holds a table without the money, and
the guest never pays without a table and a promise.

The reservation table already exists (`convex/schema.ts`, built staff-side) and the prepay
seam already exists (`open-preorder-pickup`). This change adds the *guest-facing* surface
and the binding logic that makes them one experience, then proves the whole thing on every
device a guest actually uses.

## What Changes

- **NEW guest reservation surface** — `/reserve` (and the reserve step inside `/order`):
  pick a date, a time, a party size, and a table; see live availability; confirm. The same
  availability logic that refuses a full slot for preorders refuses a double-booked table
  for reservations, and both read one source of truth.
- **Combined reserve + pre-pay** — a single guest journey: choose items, choose a slot and a
  table, pay now (Stripe; the existing `createPaymentIntent` seam), and the order is bound
  to the reservation. On the command center the order shows as scheduled *against a table*,
  and the table shows the incoming order. On arrival, staff seat the party and the food is
  there.
- **Failure-atomic binding** — the reservation and the order are written inside one
  mutation guarded by the same capacity check. A payment failure leaves no reservation and
  no order; a full slot leaves no payment. The ledger records `reserved` and `paid` as
  distinct events so the money and the table are auditable separately.
- **Calendar schedule** — a human-readable calendar view of availability (days, slots,
  remaining capacity, open/closed) for both the guest picker and the staff planner. It is a
  projection of the same slot data, never a second source.
- **Cross-device checkout proof** — the QR→order→pay spine is proven end-to-end on the
  devices a guest actually holds: phone (the QR surface, wallet/Apple Pay), tablet, and
  desktop. A simulated E2E harness drives the real Convex flow on each form factor and
  asserts every visual state transition, so the checkout is fast and correct everywhere,
  not just on the machine it was built on.
- **MDX product documentation** — a Stripe- and Ruby-inspired `DOCS/` tree written in MDX
  that a product person or a restaurant owner can read: the order model, the tender model,
  the reservation+prepay flow, capacity rules, close-of-day reconciliation, and the device
  surface map. It is the human face of the spec, and the spec is its source of truth — one
  truth, two readings.

## Impact

- Affected specs: `reservation` (new), `cross-device-checkout` (new)
- Extends: `open-preorder-pickup` (combined flow reuses its slots/capacity/prepay seams),
  `add-qerko-tender` (Qerko becomes a payable tender on a reserved dine-in order, not
  counter-only)
- Affected code: new `src/routes/reserve/*` guest flow, `convex/reservations.ts`
  (guest-facing `createReservation`, availability, binding mutation), `convex/slots.ts`
  (shared availability), `src/lib/domain/slots.ts` (pure calendar/availability core), the
  guest tracker payment sheet (reserve-aware), new `e2e/` simulated harness
- Depends on: `establish-order-types`, `build-command-center`, `open-preorder-pickup`
  (slots, capacity, prepay), `add-qerko-tender` (tender seam)
- Out of scope: phone/IVR reservations, waitlist, deposit-only (no-item) holds, native
  push notifications for reservation reminders
