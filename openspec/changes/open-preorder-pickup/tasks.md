# Tasks — open-preorder-pickup

The first order type that makes money before the guest arrives. Depends on
`establish-order-types` and `build-command-center`. `[P]` = parallelizable.

## 0. Pre-flight
- [ ] 0.1 Decide O6 — how far ahead a guest may order, and the slot interval. Written into `docs/DECISIONS.md` before any slot code. A `DECIDE` sitting.
- [ ] 0.2 Decide O7 — cancellation and refund policy for a paid preorder. Same gate. It changes the spec, not the code.
- [ ] 0.3 Grep-prove `dueAt` and pay-before-prepare are live from `establish-order-types`; do not trust the tick.

## 1. Slots — capability `preorder`
- [ ] 1.1 `src/lib/domain/slots.ts` — pure: `slotsForDay(hours, interval, cutoff, now)` and `remaining(slot, orders, capacity)`. No Convex imports.
- [ ] 1.2 Red-first tests: closed day yields none; cutoff removes the imminent slot; capacity counted in orders and in items; a slot at exactly the cutoff boundary; DST day has the right number of slots.
- [ ] 1.3 Settings: opening hours per weekday, closure dates, slot interval, per-slot capacity, cutoff minutes, prep lead minutes, no-show window. One place, `convex/settings.ts`.
- [ ] 1.4 `convex/slots.ts`: `availableSlots(day)` query built on the pure core, counting against existing paid preorders.
- [ ] 1.5 Verify: `npx convex run availableSlots` across a normal day, a closed day, and a day with one full slot.

## 2. Capacity enforcement — capability `preorder`
- [ ] 2.1 Implement the `preorder` branch of `assertCapacity` — re-check the slot at submit, inside the same mutation that writes the order.
- [ ] 2.2 Red-first test the race: two submits for the last place; exactly one succeeds, the other throws with the slot named.
- [ ] 2.3 Refusal carries the nearest available slots in its error payload so the surface can offer them.
- [ ] 2.4 Verify: the race test is green and the losing call captured no payment.

## 3. Guest flow — capability `preorder`
- [ ] 3.1 `/order` route: order type chosen up front; the preorder branch collects items, slot, `fulfilment`, contact name and phone.
- [ ] 3.2 Runes for cart state; SvelteKit form actions for every step so the flow completes without JS; platform `<dialog>` for confirmation.
- [ ] 3.3 Slot picker reads `availableSlots` live; full and cut-off slots render unavailable, with the reason, before selection.
- [ ] 3.4 Pay before the order is written — Stripe Payment Element, existing seam; on failure nothing is held and the guest is told.
- [ ] 3.5 [P] All guest strings in cs/en/zh, including every refusal.
- [ ] 3.6 [P] Storybook entries: slot picker full / closed / cut-off / available; refusal states.
- [ ] 3.7 Verify: `pnpm check` green; hand over the served URL — the flow's look and copy is a `REVIEW` sitting.

## 4. Kitchen hold and release — capability `order-orchestration`
- [ ] 4.1 KDS admits a paid preorder at `dueAt − prepLeadMinutes`; before that the command center shows it scheduled.
- [ ] 4.2 A kitchen user may pull a scheduled order forward; `dueAt` does not change and the pull is a ledger event.
- [ ] 4.3 [P] Unit-test the admission rule at every boundary, including exactly at lead time.
- [ ] 4.4 Verify: a preorder six hours out is absent from the KDS query and present on the command center in the same tick.

## 5. Arrival — capability `command-center`
- [ ] 5.1 Find an order from the command center by daily number or contact name.
- [ ] 5.2 Collection completes as a handover; eat-in binds the order to a table and continues as dine-in.
- [ ] 5.3 No-show marking after the configured window; never silent completion.
- [ ] 5.4 Verify: both handover paths land the right terminal state and the right ledger events.

## 6. Close
- [ ] 6.1 `pnpm check`, `pnpm lint`, `pnpm test` green; counts recorded.
- [ ] 6.2 Walk one preorder end to end on the dev deployment: order → pay → scheduled → released → handed over. Record what was **not** proven — real card, real phone, real guest are `DEVICE` / `PROVISION` sittings.
- [ ] 6.3 Append one line to `docs/journal.md`.
- [ ] 6.4 Update `docs/CANON.md`'s order-of-work table.
