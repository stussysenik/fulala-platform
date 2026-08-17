# Tasks — open-delivery

A delivery is a preorder with an address and a courier. `[P]` = parallelizable. Zone
geometry is a new pure module; the delivery lifecycle EXTENDS the existing
`src/lib/domain/orderStateMachine.ts` — it does not add XState.

## 0. Pre-flight
- [ ] 0.1 Decide O8 (own courier vs platform, radius, fee) — write into
      `docs/DECISIONS.md` before any zone code. A `DECIDE` sitting.
- [ ] 0.2 Grep-prove the preorder slot/capacity machinery this reuses — do not rebuild it.
- [ ] 0.3 Confirm `open-preorder-pickup` is landed; delivery reads its slots and
      `availableSlots(day)` as the arrival-time source.
- [ ] 0.4 Read the existing `src/lib/domain/orderStateMachine.ts` — this change adds
      `out_for_delivery` and `failed` to its adjacency map, gated to `delivery` via the
      existing `SKIPPED_STATES` mechanism.

## 1. Pure zone math — capability `delivery`
- [ ] 1.1 `src/lib/domain/zones.ts` — pure: `matchZone(address, zones)` returns the
      covering zone or null; `matchesZone` is the primitive. No fetch, no global state.
      New module in the domain's pure-functional core alongside `slots.ts`.
- [ ] 1.2 Red-first tests: an address inside a zone matches; an address outside all zones
      returns null; an address exactly on the boundary behaves per the defined rule
      (document the rule — pick inclusive, stick to it); zones never mutate.
- [ ] 1.3 Test: `dueAt` derivation — `arrivalToDueAt(promisedAt, travelAllowance)` returns
      `promisedAt − allowance`; pure; never negative in a way that breaks the kitchen queue
      (reject if it would be in the past).

## 2. Extend the order lifecycle machine — capability `delivery`
- [ ] 2.1 In `src/lib/domain/orderStateMachine.ts`, add `out_for_delivery` and `failed` to
      `ALLOWED_TRANSITIONS` (`ready → out_for_delivery`, `out_for_delivery → completed`,
      `out_for_delivery → failed`, `failed` terminal). Gate `out_for_delivery` to
      `orderType: "delivery"` via the existing `SKIPPED_STATES` mechanism so other types
      cannot enter it. No Convex imports.
- [ ] 2.2 Red-first tests: `ready → out_for_delivery` is permitted for delivery and rejected
      for every other type; `out_for_delivery → completed` records the delivered time;
      `out_for_delivery → failed` records the reason; `failed` is terminal.
- [ ] 2.3 Test: every transition emits a ledger-event-shaped object.

## 3. Convex zone + pricing layer — capability `delivery`
- [ ] 3.1 `convex/zones.ts` — zones queryable by the pure matcher; zone config includes
      `fee`, `minimumOrder`, `travelAllowanceMs`.
- [ ] 3.2 `convex/orders.ts` — the `delivery` branch of the submit mutation: match zone,
      enforce minimum, compute fee server-side, derive `dueAt` from the chosen slot minus
      travel allowance. Reuse preorder capacity enforcement.
- [ ] 3.3 Test (mocked DB): a delivery submit computes the fee from the zone, never
      accepts a client fee, and refuses an out-of-zone address before payment.

## 4. Courier assignment — capability `delivery`
- [ ] 4.1 Command center action: assign a courier name to a ready delivery. Writes the
      courier field and appends a ledger event. No location fields are added anywhere.

## 5. Guest flow — capability `delivery`
- [ ] 5.1 `src/routes/order/delivery/+page.svelte` — collects items (from `availableItems`),
      address, promised arrival (a slot from `availableSlots`), contact. SvelteKit form
      actions layered on the existing `orders.submitOrder` mutation so it completes without
      JS.
- [ ] 5.2 Address is matched against zones before payment; an out-of-zone address is refused
      with the boundary stated in cs/en/zh.
- [ ] 5.3 Pay before the order is written. On failure, nothing is held.

## 6. Tracker + failed delivery — capability `delivery`
- [ ] 6.1 Guest tracker shows promised arrival + state; `out_for_delivery` adds one line.
      No map, no location.
- [ ] 6.2 Failed-delivery action from the command center records a reason; the order stays
      visible and is not silently completed.

## 7. Verify — capability `delivery`
- [ ] 7.1 `pnpm check` green; all zone, lifecycle, and pricing tests green.
- [ ] 7.2 Manual: place a delivery in-zone; confirm `dueAt = arrival − allowance`, the
      kitchen cooks to `dueAt`, and the tracker states the arrival. Mark out-for-delivery,
      assign a courier, complete — confirm the ledger captures each.
- [ ] 7.3 Manual: refuse an out-of-zone address before payment; confirm no payment captured.
