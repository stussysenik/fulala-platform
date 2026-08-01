## Why

The dumplings are the product, and right now the only way to buy them is to sit down and eat
them. A pack of frozen dumplings taken home is the same kitchen's output sold a second time,
with no table turned, no server, and no pass time — the highest-margin thing the restaurant
can sell and the one that keeps a guest eating Fulala on a Tuesday when they did not come in.

Every existing assumption in the system is wrong for it. A pack is not cooked to order, so it
has no prep time and does not belong on the kitchen board. It is limited by how many are in
the freezer, not by how busy the pass is. It is sold by unit, not by portion, and the unit
sold today is the unit that must come off the count. Modelling it as a menu category would
put frozen goods in the kitchen queue and let the restaurant sell the same last pack four
times.

## What Changes

- **NEW `retail`** — packaged goods as their own order type. A guest buys from `/order`,
  pays at order time, and collects. `orderType: "retail"`, `fulfilment: "takeaway"`, no
  kitchen ticket.
- **Stock, as its own record** — a retail SKU carries a name, a price, a unit, a pack size,
  and an on-hand count. Stock is decremented when an order is paid, restored on cancellation
  or refund, and adjusted by staff with a recorded reason. Every movement is auditable.
- **Refuses at zero, visibly** — a SKU at zero cannot be added to a basket, and a basket that
  goes stale between adding and paying is refused with the SKU named. The restaurant never
  sells the pack it does not have.
- **A pick ticket, not a kitchen ticket** — a paid retail order appears on the command center
  in a lane the kitchen board does not show, listing what to take from the freezer.
- **Mixed baskets are out of scope** — a retail order contains retail SKUs only. Buying a
  pack while sitting at a table is a second order, and that is the honest model until there is
  a reason it is not.
- **Stock tool** — a staff surface for counts, receiving, and adjustments, with the reason
  recorded on every change.

## Impact

- Affected specs: `retail` (new), `order-orchestration`, `command-center`
- Affected code: new `convex/stock.ts`, new `retailSkus` and `stockMovements` tables in
  `convex/schema.ts`, `convex/orders.ts`, `convex/kds.ts` (exclusion), new
  `src/routes/admin/stock/*`, the `/order` guest flow
- Depends on: `establish-order-types` (the `retail` type, the skip of `preparing`, the
  capacity seam) and `build-command-center` (a lane to pick from)
- Out of scope: suppliers, purchase orders, cost of goods, expiry and lot tracking. Each is a
  real thing and none of them is needed to sell a pack of dumplings.
