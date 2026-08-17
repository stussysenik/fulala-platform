## Why

The dumplings are the product, and right now the only way to buy them is to sit down. A pack
of frozen dumplings taken home is the same kitchen's output sold a second time — no table
turned, no server, no pass time — the highest-margin thing the restaurant can sell and the
one that keeps a guest eating Fulala on a Tuesday when they did not come in.

Every existing assumption in the system is wrong for it. A pack is not cooked to order: no
prep time, no place on the kitchen board. It is limited by what is in the freezer, not by
how busy the pass is. It is sold by unit, the unit sold today is the unit off the count,
and selling the same last pack four times is the failure mode this change exists to prevent.

## What Changes

- **NEW `retail` capability** — packaged goods as their own order type. A guest buys from
  the `/order` retail flow, pays at order time, collects. `orderType: "retail"`, always
  `takeaway`, no kitchen ticket.
- **Stock is an immutable ledger, not a mutable counter** — a retail SKU carries name,
  price, unit, pack size, and a derived on-hand count that equals the sum of its movements.
  Movement kinds: `sold`, `restored`, `received`, `adjusted`. Every movement records who
  and, for adjustments, why. A reasonless adjustment is refused.
- **Stock enforcement is atomic and effect-wrapped** — decrement-on-sell re-checks inside
  the writing transaction; a race for the last pack lets exactly one win. The decrement
  runs in the `effect.ts` wrapper so a transient failure retries instead of double-selling.
- **Retail lifecycle skips prep via the existing mechanism** — the existing
  `src/lib/domain/orderStateMachine.ts` already records `SKIPPED_STATES.retail` (skips
  `preparing`). A paid retail order moves directly to `ready`; `preparing` is unreachable
  for retail. No new machine.
- **A pick ticket, not a kitchen ticket** — a paid retail order appears on the command
  center in a lane the kitchen board does not show, listing SKU, pack size, quantity.
- **A stock tool for staff** — manager-and-above surface listing every SKU with on-hand,
  low-stock state, movement history, plus receive and adjust actions.

## Impact

- Affected specs: `retail` (modified), `order-orchestration` (modified — retail skips prep).
- Affected code: `src/lib/retail/stock.ts` (pure movement math — genuinely new), extended
  `src/lib/domain/orderStateMachine.ts` (retail already skips prep; no new machine),
  `convex/stock.ts`, `convex/schema.ts` (SKU + movement tables), `convex/orders.ts` (retail
  submit branch), new `/order/retail` flow, new `src/routes/admin/stock/+page.svelte`.
- Depends on: `establish-order-types` (the ledger and state machine this extends),
  `sync-live-menu` (retail items are SKUs, not menu items — but the price/single-source
  discipline is the same), `build-command-center` (the pick lane).
- Blocks: nothing. Retail shares the order machine but adds no state others depend on.
- Out of scope: mixed baskets (a retail order is retail SKUs only — buying a pack while
  seated is a second order), online marketplace retail, consignment.
