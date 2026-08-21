## Context

The dumplings are the product, and right now the only way to buy them is to sit down and eat them. A pack of frozen dumplings taken home is the same kitchen's output sold a second time — no table turned, no server, no pass time — the highest-margin thing the restaurant can sell and the one that keeps a guest eating Fulala on a Tuesday when they did not come in. Retail opens that second sale.

Every existing assumption in the system is wrong for it. A pack is not cooked to order, so it has no prep time and does not belong on the kitchen board. It is limited by how many are in the freezer, not by how busy the pass is. It is sold by unit, not by portion, and the unit sold today is the unit that must come off the count. Modelling retail as a menu category would put frozen goods in the kitchen queue and let the restaurant sell the same last pack four times. It is its own order type because its constraint — stock — is its own constraint.

Like preorder and delivery, retail is a **purchase flow at `/order`**, distinct from the editorial/TV menu surface, and it carries the same micro-interaction discipline: every popover, every button state, every stock-adjusted availability toggle must be provisioned and verified individually. A SKU card's in-stock/low/out state, a quantity stepper clamped to the on-hand count, a refusal that names the SKU and shows what remains — each is its own requirement, none assumed from the happy path.

`establish-order-types` gave `retail` its skip of `preparing` and opened the capacity seam; `build-command-center` gave the paid order a pick lane to be worked from. This change fills the stock half of D14's amendment: a count per SKU, decremented on settlement, restored on cancel/refund, adjusted by staff with a reason, every movement auditable.

## Goals / Non-Goals

**Goals**
- A retail purchase flow at `/order`: browse retail SKUs (pack size, price, stock state), add to a basket that holds retail SKUs only, choose a collection time, pay at order time, collect. `orderType: "retail"`, always `takeaway`, no kitchen ticket.
- Stock as its own record: a retail SKU carries name (cs/en/zh), price, unit, pack size, on-hand count, low-stock threshold. Stock changes only through recorded movements (`sold`, `restored`, `received`, `adjusted`); every movement names actor, delta, reason (where applicable), and time. On-hand equals the fold of its movements.
- Refuses at zero, visibly: a SKU at zero cannot be added; a basket that goes stale between adding and paying is refused with the SKU named and what remains shown; the restaurant never sells the pack it does not have.
- A pick ticket, not a kitchen ticket: a paid retail order appears on the command center in a pick lane (SKU, pack, quantity, collection) that the KDS does not show; handover completes it.
- A stock tool for staff: every SKU with on-hand, low-stock state, movement history; receive and adjust (manager and above, reason required); low-stock surfaces on the command center too.

**Non-Goals**
- Mixed baskets. A retail order contains retail SKUs only; buying a pack while sitting at a table is a second order. A mixed submit throws at the mutation boundary.
- Suppliers, purchase orders, cost of goods, expiry or lot tracking. Each is real and none is needed to sell a pack of dumplings.
- Stock decremented at add-to-basket. It moves on settlement only, inside the same mutation that appends the payment record; restore on cancel/refund.
- The editorial/TV surface. Retail is purchased at `/order`; it is not signage.

## Decisions

### D1 — Retail reuses the `/order` purchase flow with a stock-aware catalogue
The retail branch shares the purchase skeleton (runes for cart state, SvelteKit form actions for every step so the flow completes without JS, pay-before-write, collection-time selection) and reads a retail catalogue instead of the menu. The SKU list renders each card's stock state (in / low / out) individually; an out-of-stock SKU cannot be added. Each SKU card, stepper, and refusal is its own requirement and proof.

### D2 — Stock is authoritative; availability is derived from recorded movements
`availability(onHand, requested)`, `applyMovement(onHand, movement)`, `foldMovements(movements)` live in pure `src/lib/domain/stock.ts` and are unit-tested red-first — zero refuses, requested > on-hand refuses, fold equals on-hand, a negative on-hand is unrepresentable. `onHand` is never patched directly; it is the fold of `stockMovements`, and an audit query proves `onHand === foldMovements(...)` for every SKU.

### D3 — Decrement on settlement, restore on cancel/refund, inside one mutation
Stock moves only in the mutation that settles payment (decrement, `sold` movement referencing the order) and the mutations that cancel/refund before handover (increment, `restored` movement referencing the original). The retail branch of `assertCapacity` re-checks every SKU inside the submit mutation, so two guests buying the last pack produce exactly one success; the loser throws with the SKU named and captures no payment.

### D4 — A pick lane the KDS does not show
A paid retail order appears on the command center in a pick lane listing SKU, pack size, quantity, and collection time; it is excluded from the KDS query entirely. Handover completes the order and appends the ledger event. The pick lane is a rendering of the same board query, filtered by type — no second source.

### D5 — The stock tool is manager-gated and reason-bound
`/admin/stock` lists every SKU with on-hand, low-stock state, and movement history. Receive and adjust are manager and above (server-side `requireRole`, not only the route gate); an adjustment with no reason is refused. Low stock surfaces on the command center too, before it hits zero.

### D6 — Every interactive element is provisioned and verified individually
Each SKU card state, the quantity stepper clamped to stock, the out-of-stock refusal, the low-stock "only N left" line, the refund/restock path, and each stock-tool action (receive, adjust) carries its own requirement and its own proof — a button's disabled state, a number input's clamp, an optimistic availability toggle reconciled by the live query. None is assumed from the happy path.

## Risks / Trade-offs

- **The SKU catalogue is a `DECIDE` sitting (task 0.1).** Which SKUs exist, their pack sizes, prices, and low-stock thresholds are not invented here; they are confirmed with the user before any stock code.
- **The last-pack race is proven by a unit test, not a load test.** Two concurrent checkouts for the last pack are red-first tested; real-world concurrency at scale is a later, named check.
- **Mixed-basket refusal is a mutation-boundary rule.** The guest surface prevents it for clarity, but the server is the authority — a mixed submit throws and writes nothing.
- **No expiry/lot tracking.** Named as out of scope; a pack is sold from a count. If lot traceability becomes required, it is a later change to `stockMovements`.

## Migration Plan

1. Confirm the SKU catalogue with the user (pack sizes, prices, low-stock thresholds).
2. `retailSkus` + `stockMovements` tables; pure `stock.ts` + red-first tests.
3. Retail branch of `assertCapacity` + the last-pack race test; decrement-on-settlement and restore-on-cancel inside the existing payment/cancel mutations.
4. The `/order` retail branch: stock-aware catalogue, SKU cards, clamped stepper, collection time, pay-before-write, every refusal in cs/en/zh.
5. Pick lane on the command center; exclusion from the KDS; handover action.
6. `/admin/stock` tool, manager-gated receive/adjust with reason, low-stock signal on the command center.
7. `check`/`lint`/`test:unit` green; sell one pack end to end on dev (order → pay → stock down → pick → handover → audit still balances); record what was not proven; update CANON's order-of-work table.

## Open Questions

- **The SKU catalogue.** Pack sizes, prices, and low-stock thresholds are a `DECIDE` sitting (task 0.1) — do not invent a catalogue.
- **Refund-before-handover restores stock; refund-after-handover does not (it is an adjustment).** The two paths are distinct movements; confirm the policy (O7) for a refund after the goods left the building.
- **Low-stock threshold value.** Configured per SKU; the value is an operational `DECIDE`, the mechanism is not.
- **Stock-tool access for the kitchen.** Assumed manager-and-above only; if the kitchen needs to see (not change) stock, that is a read-path follow-up.
