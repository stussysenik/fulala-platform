# Tasks — open-retail-freezer

Sell packaged goods from a stock ledger. `[P]` = parallelizable. Stock math is an immutable
ledger and is red-first pure.

## 0. Pre-flight
- [ ] 0.1 Read `convex/_generated/ai/guidelines.md`; confirm the `retailSkus` and
      `stockMovements` schema (additive — these are new tables).
- [ ] 0.2 Grep-prove the shared order state machine — retail adds a skip, not a new machine.
- [ ] 0.3 Confirm the `effect.ts` wrapper API for the atomic decrement.

## 1. Pure stock math — capability `retail`
- [ ] 1.1 `src/lib/retail/stock.ts` — pure: `onHand(movements)` (sum by kind), `applyMovement(
      movements, movement)` (returns a new array, never mutates), `canFulfill(movements,
      skuId, quantity)`, `lowStock(sku)`.
- [ ] 1.2 Red-first tests: `onHand` equals the sum of movements for each kind; `sold` and
      `restored` cancel; `applyMovement` does not mutate the input array (return-new);
      `canFulfill` is false at zero and true above; `lowStock` is true below threshold at
      the boundary (define: `< threshold`).
- [ ] 1.3 Test: a sequence of movements (received 40, sold 1, sold 1, adjusted −1 with
      reason) yields the correct on-hand and the adjustment carries its reason.

## 2. Verify the existing lifecycle skip for retail — capability `retail`
- [ ] 2.1 The existing `src/lib/domain/orderStateMachine.ts` already encodes
      `SKIPPED_STATES.retail = ['preparing']`. Confirm `nextStatus` walks `submitted → ready`
      for retail and that `assertTransitionForType` throws on a retail order entering
      `preparing`. This change ADDS a test proving the skip; it does not add a machine.
- [ ] 2.2 Red-first test: `submitted → ready` is permitted for retail via the existing
      `nextStatus`; `assertTransitionForType('retail', 'ready', 'preparing')` throws;
      `ready → served/completed` (handover) is permitted; the skip is recorded in the
      ledger.

## 3. Atomic decrement in an effect — capability `retail`
- [ ] 3.1 `convex/stock.ts` mutation `sellStock(orderId, lines)` — inside one transaction:
      re-check `canFulfill` for every SKU, write the order, write `sold` movements. If any
      SKU fails, the whole transaction aborts — no partial sale.
- [ ] 3.2 Wrap the write in the `effect.ts` wrapper: retry with backoff; exhaustion leaves
      no order and no movement and logs observably.
- [ ] 3.3 Test (mocked DB): the concurrent last-pack race yields exactly one order and one
      `sold` movement; the loser's error names the SKU and remaining quantity (0).
- [ ] 3.4 Test: a reasonless `adjusted` movement is refused at the boundary.

## 4. Guest flow — capability `retail`
- [ ] 4.1 `src/routes/order/retail/+page.svelte` — lists retail SKUs from stock (not menu
      items); out-of-stock SKUs are unavailable and unaddable. Collects items, contact,
      pay. SvelteKit form actions so it completes without JS.
- [ ] 4.2 Pay before the order is written; on failure nothing is held and stock is
      unchanged.

## 5. Pick lane + stock tool — capability `retail`
- [ ] 5.1 Command center: a pick lane shows paid retail orders (SKU, pack size, quantity),
      separate from the kitchen board. Handover completes the order.
- [ ] 5.2 `src/routes/admin/stock/+page.svelte` — lists every SKU with on-hand, low-stock
      state, movement history; receive and adjust actions (adjust requires a reason). Manager
      and above; a `waiter` is refused.

## 6. Verify — capability `retail`
- [ ] 6.1 `pnpm check` green; all stock, lifecycle, and concurrency tests green.
- [ ] 6.2 Manual: receive 10 packs, sell 1 (on-hand 9), refund it (on-hand 10), adjust −1
      with reason (on-hand 9). Confirm the movement history reconciles to on-hand.
- [ ] 6.3 Manual: race two submits for the last pack; confirm one wins, one is refused with
      remaining 0, no double decrement.
