## Context

The ordering code today models exactly one reality: a guest at a table, scanning a QR, eating there, paying now or at the counter. `customerOrders` carries `tableNumber`, `tableId`, and a `source` of `qr | staff | online` — but no field that says *what kind of order this is* and none that says *when it must be ready*. Every order is implicitly due immediately, and payment is four flat `payment*` columns describing one card.

That single assumption blocks the four remaining features at once, and the fix is not four features' worth of branching — it is one spine. The domain already separates the pieces this leans on:

- `src/lib/domain/orderStateMachine.ts` holds one `ALLOWED_TRANSITIONS` map — the lifecycle is already a pure function of `(from, to)`, never of order shape. Per-type "states this type skips" slots in as data against that same map; the map itself does not fork.
- `convex/paymentState.ts` already has `markPaid`, `markCashPaid`, `markRefunded`, idempotent on a reference. The change lifts those from four authored columns onto a list of settled tenders (`orderPayments`) so a second rail (Qerko) and split payment fall out without a schema reshape.
- `convex/settings.ts` already exposes `getPrepLeadMinutes`. Lead-time holding and the board's `dueAt` ordering read the same value, so a preorder held back from the kitchen and a walk-in that is due now share one definition of "ready by."
- `src/lib/domain/ledger.ts` already appends every transition to the hash-chained `orderLedger`. Stamping `orderType` into each payload is one call site, not twelve.

No table is reshaped. Every new column is additive and backfilled, so the change deploys while the restaurant is open and the dine-in flow behaves identically at the end, expressed in the new vocabulary.

## Goals / Non-Goals

**Goals**
- One order model that serves all four order types and both axes (`orderType` × `tender`) without forking the lifecycle, the board, or the ledger.
- `dueAt` is the single sort key everywhere a "when must this be ready" decision is made — the board, the KDS, capacity — and it is computed per type, never trusted from a client.
- Payment status is a fold over settled tenders; no mutation accepts or writes it. A new tender (`qerko`) lands as data, not as a new code path.
- Capacity is a server-side seam called once, before an order is written, that a later change fills in per type. The 86'd-item rule already has a real caller; slot capacity, freezer stock, and delivery radius land there in their own changes.
- Every existing order backfills to `dine_in` / `eat_in` / `dueAt = createdAt` idempotently, and the dine-in walk through the lifecycle is byte-identical afterward.

**Non-Goals**
- Any new guest surface. The dine-in flow keeps working unchanged; this is the spine everything else hangs off.
- Per-type capacity rules beyond the 86'd item. Slot capacity (`open-preorder-pickup`), freezer stock (`open-retail-freezer`), and delivery radius (`open-delivery`) each land in their own change, in the seam this one opens.
- Promoting D10–D15. Build evidence is recorded; promotion is sitting O5, the user's to close.
- A prod backfill. Everything proven here runs on `fleet-corgi-5`; `cheery-setter-27` is untouched until a deliberate, separate act.

## Decisions

### D1 — `orderType` is set once, at creation, and is immutable
`createOrder` is the only mutation that accepts `orderType`; no other mutation reads it as an argument. An existing order's type cannot change, so a backfilled `dine_in` order is `dine_in` forever, and a type mismatch between the order and its ledger events is unrepresentable. The validator runs before any price is computed, so a malformed order writes nothing.

### D2 — One lifecycle map, per-type skipped states
`ALLOWED_TRANSITIONS` stays the single authority. A per-type `SKIPPED_SET` (e.g. `retail` skips `preparing`) is data read by `nextStatus`/`canTransitionForType`; the type never names a state the map does not contain, so a `retail` order cannot be moved into `preparing` — the transition is illegal by the shared map, not by a per-type branch. This keeps one door that every transition walks through.

### D3 — `dueAt` is computed per type and never client-supplied on a walk-in
`dine_in` is due at submit time and the validator discards a client-supplied slot; `preorder`/`delivery`/`retail` take the guest's chosen time, with `delivery` subtracting the zone travel allowance later (in `open-delivery`). The board sorts by `dueAt`, and the KDS holds anything whose `dueAt` is further out than the prep lead — one definition of "ready by" shared by `urgencyOf`, `kitchenHoldState`, and `promisedAt`.

### D4 — Payments are a list of settled tenders; status is a fold
`orderPayments` rows carry `tender: stripe | qerko | cash`, an amount in minor units, a reference, an actor, and a timestamp. `paymentStatusOf` folds them against the total (`unpaid` → `partial` → `paid` → `refunded`); no mutation accepts or writes `paymentStatus`. The engaged-but-unconfirmed rail is carried by `paymentIntentId`, not a status — no money has moved, so there is nothing to fold. `qerko` is a value of `tender` and touches nothing else.

### D5 — Pay-before-prepare is one fold over two axes
`heldForPayment(orderType, paymentStatus)` is pure and shared by `kds.listKitchen` and `kds.advance`. A prepaid type (`preorder`, `delivery`, `retail`) is held at anything short of `paid`; `dine_in` is exempt. The gate lives at the kitchen seams; once a pass has started, a later refund is a manager problem, not a reason to freeze a half-cooked ticket.

### D6 — Capacity is a seam, not a switch
`assertCapacity(ctx, order)` is called once in `submitOrder`, after re-pricing and before the daily number is claimed. It does not dispatch on `orderType` today because no per-type rule has a table to read — slot capacity, freezer stock, and delivery radius exist in no table yet, and a `switch` with empty arms is scaffolding. The order row is passed whole, so `orderType` is in hand the moment the first per-type rule lands. The refusal is a `ConvexError` carrying the item named in all three languages.

## Risks / Trade-offs

- **`getAllOrders` does one `by_order` read per order returned.** Unbounded without `limit`. Fine at today's ~20 orders; a real cost at a year of them, named as a follow-up, not fixed here.
- **`partial` has never been observed in a database.** The fold returns it and the unit tests cover it, but no rail writes a short row today. The board renders it as "Unpaid" by falling through `payLabel`.
- **The stored `paymentStatus` column still exists on old rows.** Dropping it from `schema.ts` needs the prod backfill to have run first; it is read only by `backfillOrderPayments` in the meantime.
- **Two languages on the guest surface, three on the item.** `Lang` is `'en' | 'cs'`; Chinese exists as a per-item name, never as a UI locale. The refusal sentence is cs/en and the *item* is named in all three. A zh UI locale is a change of its own.
- **Prod `cheery-setter-27` is untouched by this change.** Schema, backfills, and payment rows are `fleet-corgi-5`-only; a prod backfill is a separate, deliberate act.

## Migration Plan

1. Additive columns + indexes in `convex/schema.ts`; `backfillOrderTypes` and `backfillOrderPayments` migrations, idempotent, with a `{check:true}` dry-run mode.
2. Pure domain (`orderType.ts`, `orderPayments.ts`, `capacity.ts`) unit-tested red-first, with no Convex imports.
3. Wire `validateOrderShape`, `assertTransitionForType`, `paymentStatusOf`, `heldForPayment`, and `assertCapacity` into the existing mutation seams — none of which change shape, only call a new pure function first.
4. Backfill `fleet-corgi-5`; run `verify-lifecycle`, `verify-payments`, `verify-prepay`; record counts. Narrow the columns to required once the backfill is proven.
5. Prod is not touched. Promotion of D10–D15 is sitting O5.

## Open Questions

- **O5 (promote D10–D15).** Build evidence is recorded; the decision to promote is the user's.
- **Prod backfill timing.** The migrations are written; running them on `cheery-setter-27` is a deliberate act this change does not take.
- **Headless board test coverage.** `verify-lifecycle.mjs` proves the lifecycle over Convex, but a browser-level board render is a `DEVICE` sitting, not a unit this change closes.
