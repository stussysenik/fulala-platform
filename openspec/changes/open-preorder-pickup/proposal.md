## Why

A guest who knows they want dumplings at 18:30 currently has one option: turn up, sit down,
order, and wait for the kitchen like everyone else. The restaurant, in turn, learns about
that demand at 18:30 — the least useful moment possible.

Preorder fixes both ends of that. The guest picks a time, pays, walks in, and the food is
there. The kitchen sees the evening's committed demand in the morning and can prep against
it. It is the first order type that produces money before the guest arrives, and the first
that makes the day predictable rather than reactive.

It is also the order type that proves the spine is right: it is the first thing that needs
`dueAt` to mean something, the first that requires payment before preparation, and the first
where capacity has to refuse a guest to their face rather than silently overcommit the pass.

## What Changes

- **NEW `preorder`** — a guest-facing flow at `/order`: choose items, choose a slot, choose
  eat-in or collection, pay, receive a tracker link. `orderType: "preorder"`.
- **Slots and capacity** — the day is divided into slots of a configured length. Each slot
  has a capacity, expressed in orders and in items, and a slot that is full is shown as
  unavailable at the moment the guest looks at it, not after they try to pay.
- **Lead time and cutoff** — a slot closes a configured number of minutes before it starts.
  A slot inside the cutoff is not offered.
- **Prepaid** — the order does not reach the kitchen until payment settles. This is the
  `establish-order-types` rule, exercised for the first time.
- **Kitchen holding** — the order is visible on the command center from the moment it is
  paid, marked as scheduled, and enters the KDS queue only at its prep lead time.
- **Arrival** — the guest arrives, staff find the order by its daily number or the guest's
  name, and hand it over or seat them. Collection and eat-in differ only in that handover.
- **Opening hours and closures** — slots exist only inside opening hours, and a day the
  restaurant is closed offers nothing.

## Impact

- Affected specs: `preorder` (new), `order-orchestration`, `command-center`
- Affected code: new `src/routes/order/*` guest flow, new `convex/slots.ts`, `convex/orders.ts`,
  `convex/kds.ts`, `convex/settings.ts` (hours, slot length, capacity, cutoff, lead time)
- Depends on: `establish-order-types` (`dueAt`, pay-before-prepare, capacity seam) and
  `build-command-center` (somewhere for a scheduled order to be visible and workable)
- Open decisions before build: O6 — how far ahead a guest may order, and what slot interval.
  O7 — the cancellation and refund policy for a paid preorder. Both are `DECIDE` sittings and
  both change the spec, not the code.
