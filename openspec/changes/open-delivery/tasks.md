# Tasks — open-delivery

A preorder with somewhere to go and someone carrying it. Keep it that small. Depends on
`establish-order-types`, `build-command-center`, `open-preorder-pickup`. `[P]` = parallelizable.

## 0. Pre-flight — hard gate
- [ ] 0.1 O8 decided and written into `docs/DECISIONS.md`: own courier or a platform, the radius, the fee, the minimum order. **If the answer is a platform, stop — this change is replaced, not extended.**
- [ ] 0.2 Grep-prove the preorder slot and capacity machinery is live and reusable.

## 1. Zones — capability `delivery`
- [ ] 1.1 `deliveryZones` table: name, boundary (postcode list or radius from the restaurant — whichever O8 chose), fee, minimumOrder, travelMinutes, active.
- [ ] 1.2 `src/lib/domain/zones.ts` — pure: `zoneFor(address)`, `feeFor(zone)`, `meetsMinimum(basket, zone)`.
- [ ] 1.3 Red-first tests: address outside every zone; basket below minimum; two overlapping zones resolve deterministically.
- [ ] 1.4 Verify: zone resolution is decided server-side only; a client-supplied fee is rejected as an unknown argument.

## 2. Order shape — capability `delivery`
- [ ] 2.1 Add `address`, `promisedAt`, `zoneId`, `courier`, `departedAt`, `deliveredAt` to the order schema; all optional except on `delivery`.
- [ ] 2.2 Extend `validateOrderShape` for `delivery`: address, contact name, phone, `promisedAt` required.
- [ ] 2.3 `dueAt = promisedAt − zone.travelMinutes`, computed server-side at submit.
- [ ] 2.4 [P] Unit-test the derivation, including a zone whose allowance would put `dueAt` in the past — refuse, naming the earliest possible arrival.
- [ ] 2.5 Verify: the kitchen's ready-by and the guest's arrive-by differ by exactly the zone allowance.

## 3. Handoff state — capability `order-orchestration`
- [ ] 3.1 Add `out_for_delivery` to `ALLOWED_TRANSITIONS`, reachable only from `ready` and only for `orderType: "delivery"`.
- [ ] 3.2 Red-first tests: a dine-in order cannot enter it; a delivery cannot skip it; delivered is terminal.
- [ ] 3.3 Ledger events for departure, delivery, and failed delivery, each carrying courier and time.
- [ ] 3.4 Verify: `scripts/verify-lifecycle.mjs` extended; every case green including the failure path.

## 4. Guest flow — capability `delivery`
- [ ] 4.1 Delivery branch of `/order`: address entry, zone resolution with the refusal stated before payment, fee and minimum shown before checkout, arrival-time selection reusing the preorder slot picker.
- [ ] 4.2 Tracker gains an out-for-delivery line stating the promised time. No map, no location.
- [ ] 4.3 [P] cs/en/zh for every string, including outside-the-area and below-minimum refusals.
- [ ] 4.4 Runes and SvelteKit form actions only; any dependency recorded with what it beat.
- [ ] 4.5 Verify: `pnpm check` green; hand over the served URL — a `REVIEW` sitting.

## 5. Command center — capability `command-center`
- [ ] 5.1 Delivery rows show address, zone, promised arrival, and courier.
- [ ] 5.2 Assign-courier, mark-departed, mark-delivered, mark-failed actions, role-gated server-side.
- [ ] 5.3 An out-for-delivery order stays visible until it reaches a terminal state; a failed delivery stays with its reason.
- [ ] 5.4 Verify: a waiter token calling a manager-only delivery action throws.

## 6. Close
- [ ] 6.1 `pnpm check`, `pnpm lint`, `pnpm test` green; counts recorded.
- [ ] 6.2 Walk one delivery end to end on dev: order → pay → cook to ready-by → depart → delivered. Record what was **not** proven — a real address and a real courier are `DEVICE` sittings.
- [ ] 6.3 Append one line to `docs/journal.md`.
- [ ] 6.4 Update `docs/CANON.md`'s order-of-work table; all four order types now open.
