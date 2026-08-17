## Why

A guest who knows they want dumplings at 18:30 currently has one option: turn up, sit down,
and wait. The restaurant learns about that demand at 18:30 — the least useful moment
possible. Preorder fixes both ends: the guest picks a time, pays, walks in to food that is
ready; the kitchen sees the evening's committed demand in the morning and preps against it.

This is the first order type that produces money before the guest arrives and the first that
makes the day predictable. It is also the spine's stiffest test: the first thing that needs
`dueAt` to mean something, the first that requires payment before preparation, and the first
where capacity must refuse a guest to their face rather than silently overcommit the pass.

## What Changes

- **NEW `preorder` capability** — a guest-facing flow at `/order/preorder`: real menu items
  (from `sync-live-menu`), a slot picker, fulfilment choice (eat-in / collection), pay,
  receive a tracker. `orderType: "preorder"`.
- **Slots and capacity extend the existing pure core** — the day is divided into slots of
  a configurable length; each slot has a capacity in orders and in items. The existing
  `src/lib/domain/slots.ts` (`generateSlots`, `remainingKitchen`, `remainingTables`,
  `calendarForRange`) is the single source of truth and is EXTENDED (item-count capacity,
  DST-correct generation, `nearestAvailable`), not re-created. A thin Convex layer counts
  against paid preorders.
- **Preorder lifecycle extends the existing order machine** — the existing
  `src/lib/domain/orderStateMachine.ts` (`ALLOWED_TRANSITIONS`, `SKIPPED_STATES`,
  `assertTransitionForType`) is the single spine and is EXTENDED with the preorder states
  `scheduled → admitted → pulled_forward → noshow`, not re-created in XState. The
  kitchen-hold rule (`dueAt − prepLeadMinutes`) is a pure predicate the shell reads.
- **Capacity enforcement runs in an effect** — the re-check-at-submit is a Convex mutation
  wrapped so the write is atomic; the losing side of a race gets the nearest available
  slots in the error payload.
- **Arrival is a command-center action** — find by daily number or name, complete as
  handover (collection) or bind to a table (eat-in). No-show is a timed transition.

## Impact

- Affected specs: `preorder` (modified), `order-orchestration` (modified), `menu`
  (modified — reads `sync-live-menu`'s `availableItems`).
- Affected code: extended `src/lib/domain/slots.ts` and `orderStateMachine.ts` (pure),
  new `src/lib/effect.ts` (side-effect wrapper), `convex/slots.ts`, `convex/orders.ts`
  (capacity mutation), new `src/routes/order/preorder/+page.svelte` (guest flow).
- Depends on: `establish-order-types` (spine, `dueAt`, pay-before-prepare), `build-
  command-center` (scheduled-order visibility), `sync-live-menu` (real items/prices).
- Blocks: `open-delivery` (reuses slots/capacity wholesale), `reserve-and-prepay`
  (binds this order + a reservation).
- Open decisions before build: O6 — how far ahead a guest may order, and slot interval.
  O7 — cancellation and refund policy. Both are `DECIDE` sittings written into
  `docs/DECISIONS.md` before slot code.
- Out of scope: reservations (that is `reserve-and-prepay`), delivery (that is
  `open-delivery`).
