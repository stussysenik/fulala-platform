# Tasks — open-retail-freezer

Frozen dumplings sold from a count, not from the pass. Depends on `establish-order-types`
and `build-command-center`. `[P]` = parallelizable.

## 0. Pre-flight
- [ ] 0.1 Confirm with the user which SKUs exist, their pack sizes, prices, and low-stock thresholds. A `DECIDE` sitting — do not invent a catalogue.
- [ ] 0.2 Grep-prove the `retail` skip of `preparing` landed in `establish-order-types`.

## 1. Stock records — capability `retail`
- [ ] 1.1 `retailSkus` table: name (cs/en/zh), price (minor units), unit, packSize, onHand, lowStockAt, active. Index by active.
- [ ] 1.2 `stockMovements` table: skuId, kind (`sold|restored|received|adjusted`), delta, reason, actor, orderId (optional), at. Index `by_sku`.
- [ ] 1.3 `src/lib/domain/stock.ts` — pure: `availability(onHand, requested)`, `applyMovement(onHand, movement)`, `foldMovements(movements)`.
- [ ] 1.4 Red-first tests: zero refuses; requested > onHand refuses; fold of movements equals onHand; a negative on-hand is unrepresentable.
- [ ] 1.5 Verify: an audit query proving `onHand === foldMovements(...)` for every SKU.

## 2. Sell path — capability `retail`
- [ ] 2.1 Implement the `retail` branch of `assertCapacity`: re-check every SKU inside the submit mutation.
- [ ] 2.2 Refuse a mixed basket (retail SKU + menu item) at the mutation boundary.
- [ ] 2.3 Decrement on settlement only, in the same mutation that appends the payment record; restore on cancel and refund.
- [ ] 2.4 Red-first race test: two guests buying the last pack; exactly one succeeds, the loser captures no payment.
- [ ] 2.5 Verify: after a sell-then-refund cycle the on-hand count returns to its starting value and two movements exist.

## 3. Guest flow — capability `retail`
- [ ] 3.1 Retail branch of `/order`: SKU list with pack size and price, quantity stepper, contact name, collection time.
- [ ] 3.2 Out-of-stock SKUs render unavailable and cannot be added; low stock states the remaining count.
- [ ] 3.3 Pay before the order is written; on refusal, name the SKU and show what remains.
- [ ] 3.4 [P] cs/en/zh for every string including every refusal.
- [ ] 3.5 [P] Storybook: SKU card in stock / low / out; refusal state.
- [ ] 3.6 Runes and SvelteKit form actions only; any dependency recorded in `docs/DECISIONS.md` with what it beat.
- [ ] 3.7 Verify: `pnpm check` green; hand over the served URL — a `REVIEW` sitting.

## 4. Pick lane — capability `command-center`
- [ ] 4.1 A pick lane on `/admin` for paid retail orders: SKU, pack size, quantity, collection time.
- [ ] 4.2 Exclude retail orders from the KDS query entirely.
- [ ] 4.3 Handover action completes the order and appends the ledger event.
- [ ] 4.4 Verify: a paid retail order appears in the pick lane and is absent from `/admin/board`.

## 5. Stock tool — capability `retail`
- [ ] 5.1 `/admin/stock`: every SKU with on-hand, low-stock state, and its movement history.
- [ ] 5.2 Receive and adjust actions, manager and above, reason required; server-side role gate, not only the route guard.
- [ ] 5.3 Low-stock signal surfaces on the command center too.
- [ ] 5.4 Verify: a waiter token calling a stock mutation via `npx convex run` throws; an adjustment with no reason throws.

## 6. Close
- [ ] 6.1 `pnpm check`, `pnpm lint`, `pnpm test` green; counts recorded.
- [ ] 6.2 Sell one pack end to end on dev: order → pay → stock down → pick → handover → audit still balances. Record what was **not** proven.
- [ ] 6.3 Append one line to `docs/journal.md`.
- [ ] 6.4 Update `docs/CANON.md`'s order-of-work table.
