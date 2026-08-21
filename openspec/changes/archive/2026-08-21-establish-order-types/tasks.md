# Tasks — establish-order-types

The spine. Nothing here ships a new guest surface; the dine-in flow must behave identically
at the end, expressed in the new vocabulary. `[P]` = parallelizable.

> **Session 2026-08-01.** Baseline recorded, pure core built red-first, shell wired.
> Everything still unticked below needs a live Convex deployment — none of it was run, and
> none of it is claimed. Gate output at the bottom.

## 0. Pre-flight
- [x] 0.1 Baseline recorded: `pnpm test:unit` **119/119 pass**, `pnpm check` **0 errors / 29 warnings** (1450 files). `pnpm test` is Playwright E2E and needs a running server — not the unit gate.
- [x] 0.2 Target confirmed against `docs/DEPLOYMENTS.md` §1: **`fleet-corgi-5`** (the dev mirror; `CONVEX_DEPLOYMENT=dev:fleet-corgi-5` in `apps/web-menu/.env.local`). Prod `cheery-setter-27` untouched.

## 1. Schema + migration — capability `order-types`
- [x] 1.1 `convex/schema.ts` `customerOrders` now carries `orderType`, `fulfilment`, `dueAt`, `contact`, `address` — all optional pending the backfill. `channel` untouched.
- [x] 1.2 Indexes `by_due` on `["dueAt"]` and `by_type_due` on `["orderType", "dueAt"]` added.
- [x] 1.3 `convex/migrations.ts` → `backfillOrderTypes`: every existing order → `dine_in` / `eat_in` / `dueAt = createdAt`. Idempotent (skips rows already complete); `{ check: true }` reports without writing.
- [x] 1.4 Ran on `fleet-corgi-5` (2026-08-01): `{check:true}` → `missing 16 / total 16`; run → `patched 16`; re-check → **`missing 0 / total 16`**.
- [x] 1.5 Narrowed to required and pushed — Convex validates every existing doc on push, so the accepted deploy *is* the assertion that all 16 rows carry all three. The narrowing also caught a real hole: `addItemToOrder` creates an order implicitly and set none of them; it now writes `dine_in` / `DEFAULT_FULFILMENT.dine_in` / `dueAt = now`.
- [x] 1.6 `npx convex run migrations:backfillOrderTypes '{"check":true}'` → `missing 0`, which is exactly "every order carries a type, a fulfilment and a due time". **Not proven:** `channel` equality against a pre-migration snapshot — no snapshot was taken; the patch writes only those three fields, so it is unchanged by construction, not by measurement.

## 2. Creation-time validation — capability `order-types`
- [x] 2.1 `src/lib/domain/orderType.ts` — pure, zero Convex imports: `REQUIRED_FIELDS` per type, `DEFAULT_FULFILMENT`, `FORCED_FULFILMENT`, `validateOrderShape` returning a typed `{ code, field, message }` result.
- [x] 2.2 Red-first proven: `orderType.test.ts` written first and run **failing** (module absent), then green. Covers preorder-without-`dueAt`, dine-in-without-table, delivery forced to takeaway, retail defaulting to takeaway, due-in-past, delivery-without-phone.
- [x] 2.3 `validateOrderShape` runs at the top of `createOrder` in `convex/orders.ts`, before any pricing.
- [x] 2.4 `orderType` is settable only in `createOrder`; no other mutation accepts it as an argument, so an existing order's type cannot be changed.
- [x] 2.5 Proven on `fleet-corgi-5` by `scripts/verify-lifecycle.mjs`: seven invalid creates all rejected (dine-in without a table, preorder without a due time, delivery without a phone, delivery without an address, retail without a contact, preorder due in the past, delivery asked to be eaten in) and all four valid creates land with the right `fulfilment` and a `dueAt` — delivery/retail forced to `takeaway`, dine-in/preorder `eat_in`.

## 3. Due time + kitchen hold — capability `order-orchestration`
- [x] 3.1 `dueAt = createdAt` for `dine_in`, enforced in the validator — a client-supplied slot on a dine-in order is discarded, not honoured.
- [x] 3.2 `prepLeadMinutes` added to `convex/settings.ts` (`getPrepLeadMinutes` / `updatePrepLeadMinutes`, `DEFAULT_PREP_LEAD_MINUTES = 45`, manager-gated).
- [x] 3.3 `convex/kds.ts` `listKitchen` filters out `held` orders and sorts ascending by `dueAt`. **Deviation:** it still reads the `by_status` index (the board is defined by `status === "submitted"`) and orders by `dueAt` after; `by_due` alone cannot express that filter.
- [x] 3.4 [P] `kitchenHoldState(dueAt, now, leadMinutes)` unit-tested — `queued` / `held` / `overdue`, including the exact boundary at the lead window.
- [x] 3.5 Proven in the same run: two **paid** preorders, one due in 6 hours and one due in 10 minutes — the far one is absent from `kds:listKitchen`, the near one is on it. Both are paid, so this isolates the lead-time hold from the money hold (5.6).

## 4. State machine per type — capability `order-orchestration`
- [x] 4.1 `orderStateMachine.ts` keeps the single `ALLOWED_TRANSITIONS` map and adds `SKIPPED_STATES`, `nextStatus`, `canTransitionForType`, `assertTransitionForType`.
- [x] 4.2 Red-first tests in `orderStateMachineByType.test.ts`: `retail` submit → `ready` directly; `retail` → `preparing` throws; `dine_in` still walks every stage and rejects the skip.
- [x] 4.3 Every lifecycle write now goes through `assertTransitionForType`: `submitOrder`, `kds.advance`, `kds.complete` and `orders.cancelOrder`. `assertTransition` is no longer imported by any Convex mutation. Today the per-type gate is the same door as the untyped one for all four types (nothing skips `submitted`, `served`, `completed` or `cancelled`) — the point is that it stays the *only* door when a type does. **Still unguarded: `orders.completeOrder` (the waiter's settle button) patches straight to `completed` with no state check at all — pre-existing, not opened here; see below.**
- [x] 4.4 `appendLedgerEvent` stamps `orderType` into every payload from the order row, in one place rather than at the twelve call sites; a payload that already names a type (the `created` event, written before the row is readable) wins. Its `payload` type narrowed from `unknown` to `Record<string, unknown>` so tsc enforces the merge. Proven on `fleet-corgi-5` by `npx convex data orderLedger --order desc`: `created`, `item_added`, `submitted` and `paid` all carry `"orderType": "preorder"`, and `orderLedger:verify` → `{ ok: true, checkedThrough: 134 }`, so the chain is intact across the payload shape change.
- [x] 4.5 `scripts/verify-lifecycle.mjs` extended: **48 passed / 0 failed** on `fleet-corgi-5`. Each type walks its own path — `dine_in`/`preorder`/`delivery` through preparing→ready→served→completed, `retail` submitted→ready→served→completed with `advance → preparing` rejected. `verify-prepay` 8/8 and `verify-payments` 17/17 re-run green after the seam change.

## 5. Tenders — capability `online-payments`
- [x] 5.1 `orderPayments` table added: `orderId`, `tender`, `amount` (signed minor units), `reference`, `actor`, `at`. Indexes `by_order` and `by_reference`.
- [x] 5.2 `recordPayment()` in `convex/paymentState.ts` — one `by_reference` read gated by `isDuplicateReference`, then insert. Called from `markPaid` (tender `stripe`, reference = PaymentIntent id, actor `webhook`), `markCashPaid` (`cash:<orderId>`), and `markRefunded` (signed-negative row, `refundId` or `refund:<orderId>`).
- [x] 5.3 `migrations:backfillOrderPayments` — ran on `fleet-corgi-5`: `pending 5 → written 5`; re-run → `written 0` (idempotent, gated on the same `by_reference` read the webhook uses). A refunded order gets its signed negative row too.
- [x] 5.4 `convex/lib/payments.ts` → `paymentStatusOf(ctx, order)` folds `orderPayments` by_order against the order total. Every read path uses it (`kds.listKitchen`, `orders.getOrderById`, `getLatestForSession`, `getAllOrders`) and so do the four settlement guards in `paymentState.ts`; `payments.ts` inherits it through `getOrderById`. **No mutation ever accepted `paymentStatus` as an argument** (it was only ever patched), and now none writes it either — `markProcessing` stamps `paymentIntentId` alone. Proven on `fleet-corgi-5`: `verify-payments.mjs` **17 passed / 0 failed**, including `paymentStatus = paid` after a cash settle and `= refunded` after the refund, while `npx convex data customerOrders --order desc` shows those same newest orders carry **no `paymentStatus` column at all** — the value can only have come from the rows. Spec amended: `processing` is not a settlement status (no money has moved); the engaged rail is carried by `paymentIntentId`. The column stays in `schema.ts` as legacy, read only by `backfillOrderPayments`, and is dropped once prod is backfilled.
- [x] 5.5 [P] `src/lib/domain/orderPayments.ts` + tests: nothing → `unpaid`; short → `partial`; exact and over → `paid`; refund row → `refunded`; split across tenders sums to `paid`; `isDuplicateReference` for webhook idempotency.
- [x] 5.6 Pay-before-prepare enforced at both kitchen seams. `heldForPayment(orderType, paymentStatus)` (pure, red-first: 3 tests failed on the missing export, then green) folds the two axes in one place — a prepaid type is held at anything short of `paid`, so `partial` and `refunded` hold too. `kds.listKitchen` now folds `paymentStatusOf` *before* filtering and drops held tickets off the board; `kds.advance` gates only the exit from `submitted` (once the pass has started, a later refund is a manager problem, not a reason to freeze a half-cooked ticket). Proven on `fleet-corgi-5` by `scripts/verify-prepay.mjs` — **8 passed / 0 failed**: unpaid preorder absent from the board and `advance` rejected; the same order after `markCashPaid` appears and advances; an unpaid `dine_in` appears and advances untouched.
- [x] 5.7 Proven on `fleet-corgi-5`: `paymentState:markPaid` run **twice** with the same `pi_test_dupe_5_7` → `orderPayments` rows matching that reference = **1**, `paid` ledger events for that order = **1**.

## 6. Capacity seam — capability `order-types`
- [x] 6.1 `convex/lib/capacity.ts` → `assertCapacity(ctx, order)`, over the pure fold in `src/lib/domain/capacity.ts` (`checkAvailability` names every 86'd item once, in cart order; a line the menu no longer knows is pricing's refusal, not capacity's). **Deviation from the task text: it does not dispatch on `orderType`, because there is nothing yet to dispatch to.** Slot capacity, freezer stock and delivery radius exist in no table; a `switch` with four empty arms is scaffolding. The order row is passed whole, so `orderType` is in hand the moment the first per-type rule lands.
- [x] 6.2 Called from `submitOrder` after re-pricing and before the daily number is claimed — so a refusal writes nothing at all.
- [x] 6.3 The refusal travels as a `ConvexError` carrying `{ code: 'item_unavailable', items: [{ name, nameLocal, nameChinese }] }`. `capacityErrorFrom` recognises it on the client (anything else keeps the generic message), `itemLabel` names the item Czech-or-English first with the Chinese name after, and `OrderCart` renders the line above the checkout button (`orderUnavailableTitle` / `orderUnavailableHelp`, cs + en) instead of the old `alert()`. **The guest UI has two locales, not three** — `Lang` is `'en' | 'cs'`; Chinese exists as a per-item name, never as a UI language. So the sentence is cs/en and the *item* is named in all three. A zh locale is a change of its own, not a line in this one.
- [x] 6.4 Proven on `fleet-corgi-5` by `verify-lifecycle.mjs` — **55 passed / 0 failed** (was 48). The item is 86'd while it already sits in a cart: submit is refused, the payload carries `code: item_unavailable`, names `Shrimp Har Gow Dumplings` and carries both `nameLocal` and `nameChinese`, the order is still `active` (nothing written), and the same cart submits once the item is switched back on.

## 7. Close
- [x] 7.1 `check` **0 errors / 29 warnings (1461 files** — the 29 are the pre-existing baseline); `test:unit` **187/187** (was 119 at baseline); `lint` now exists — added `"lint": "oxlint convex src"` to `apps/web-menu/package.json`, **exit 0, 0 errors / 29 warnings**. `pnpm test` is Playwright and still needs a running server; it was not run.
- [x] 7.2 **Server side: proven.** The dine-in walk in `verify-lifecycle.mjs` is unchanged and green (create → add → submit → preparing → ready → served → completed, unpaid throughout, never held). **Guest side: not self-certifiable here** — the phone QR scan through to the board is the user's standing `DEVICE` sitting (`O1`), and the cart's sold-out banner is the user's `REVIEW` sitting. Both are the user's to close, not Claude's.
- [x] 7.3 Appended to `docs/journal.md`.
- [x] 7.4 D10–D15 each carry a dated **Build evidence** line in `docs/DECISIONS.md`; D14 is **amended** (the prep half is built and proven, the stock half exists in no table and lands in `assertCapacity` with `open-retail-freezer`). Status left `proposed` — promoting them is sitting **O5**, the user's to close, not Claude's.

## What this session did NOT prove

*(Session 1, 2026-08-01 — the pure core. Superseded in part by session 2 below.)*

- ~~Nothing ran against a Convex deployment.~~ Session 2 deployed to `fleet-corgi-5`,
  ran both backfills, and proved webhook idempotency there. **Prod `cheery-setter-27`
  has had none of it** — schema, backfills, and payment rows are dev-only.
- No guest surface sends `orderType`; every existing caller still creates a `dine_in`
  order by omission, which is why the dine-in flow is expected to be unchanged. That
  expectation is untested end to end (`DEVICE` sitting, O1).
- No `lint` gate exists to run. That is a defect in the gate, not a pass.

## Session 2 — 2026-08-01, the deployment boundary

Ran against **`fleet-corgi-5`** (dev). Gates after: `test:unit` **165/165**,
`check` **0 errors / 29 warnings / 1455 files** — both unchanged from session 1, which is
the point: the spine narrowed and the payment rail landed without moving a gate.

**Not proven, and not claimed:**

- **Prod is untouched.** `cheery-setter-27` still has the *optional* schema and no
  `orderPayments` rows. Running the two backfills there is a separate, deliberate act.
- ~~**`paymentStatus` is still stored truth** (5.4).~~ Closed in session 3 — see below.
- **Pay-before-prepare is still unenforced** (5.6) — `requiresPaymentBeforePrepare()`
  has no caller.
- **`submitOrder` and `kds.complete` still call the untyped `assertTransition`** (4.3),
  so a `retail` order can be walked through `preparing` by those two paths.
- The duplicate-webhook proof used a hand-run `markPaid`, not a signature-verified
  Stripe delivery through `http.ts`. The idempotency gate is proven; the HTTP path
  above it is not re-proven.

## Session 3 — 2026-08-01, payment status becomes a fold

5.4 only. `paymentStatus` is now computed from `orderPayments` at every read and written
nowhere. Gates after: `test:unit` **165/165**, `check` **0 errors / 29 warnings / 1456
files** (one file more than session 2 — `convex/lib/payments.ts`), `verify-payments.mjs`
**17/17 on `fleet-corgi-5`**.

**Not proven, and not claimed:**

- **`partial` has never been observed in a database.** The fold returns it and the unit
  tests cover it, but no rail writes a short row today, so no deployed order has ever
  read `partial`. The board renders it as "Unpaid" by falling through `payLabel`.
- **The stored column still exists on old rows** and `backfillOrderPayments` still mines
  it. Dropping it from `schema.ts` needs the prod backfill to have run first.
- **`getAllOrders` now does one `by_order` read per order returned.** Unbounded when
  called without `limit`. Fine at today's ~20 orders; it is a real cost at a year of them.
- 5.6 (pay-before-prepare) and 4.3 (`submitOrder` / `kds.complete` still untyped) are
  untouched by this session.

## Session 4 — 2026-08-01, pay before prepare

5.6 only. Gates after: `test:unit` **168/168** (was 165 — three for `heldForPayment`),
`check` **0 errors / 29 warnings / 1456 files** (unchanged), `verify-prepay.mjs`
**8/8 on `fleet-corgi-5`**.

**Not proven, and not claimed:**

- **No guest surface can create a prepaid order yet**, so the hold has never been hit by
  a real guest — only by `verify-prepay.mjs` driving `createOrder` directly.
- **`submitOrder` still calls the untyped `assertTransition`** (4.3), and `kds.complete`
  with it. Pay-before-prepare closes the *kitchen* seam; it does not stop a `completeOrder`
  path marking an unpaid preorder completed.
- **The board's hold is a filter, not a lane.** Staff have no view of held-for-payment
  tickets at all — they are invisible, not visibly waiting on money. That is a command
  center question (`build-command-center`), not this change.

## Session 5 — 2026-08-01, one door per type + the four-type proof

Closed 2.5, 3.5, 4.3, 4.4, 4.5 on `fleet-corgi-5`. What this session did NOT prove:

- ~~**`orders.completeOrder` has no lifecycle guard at all**~~ — **closed in session 6.**
  The caller check came back empty: nothing in the repo called it, and `kds.complete` already
  does the identical write behind `assertTransitionForType(..., "completed")` for
  `KITCHEN_PLUS`, a superset of `WAITER_PLUS`. So the mutation was deleted rather than
  guarded — one settle door, no role regression for waiters.
- **Prod `cheery-setter-27` still has none of this** — no `orderType` columns, no
  `orderPayments`, no `loginAttempts`. Everything above is dev-only.
- The `dueAt` hold was proven with two *different* orders (one due far, one due near), not by
  moving one order's clock — no mutation can change `dueAt`, by design.

## Session 6 — 2026-08-01, the capacity gate + close

Closed 6.1–6.4, 7.1, 7.4 on `fleet-corgi-5`. What this session did NOT prove:

- **No human has seen the sold-out banner.** `OrderCart` renders the refused items above the
  checkout button and the server proof shows the payload reaching the client shape, but the
  guest surface itself is the user's on-device check (7.2).
- **The refusal sentence has two languages, not three.** cs + en, with the item named in all
  three of its own names. A zh UI locale does not exist and was not invented here.
- **`assertCapacity` enforces one rule.** Slot capacity, freezer stock and delivery radius are
  named in its doc comment and built by no one yet.
- **Prod `cheery-setter-27` still has none of this change** — no `orderType` columns, no
  `orderPayments`, no `loginAttempts`. Everything proven above is `fleet-corgi-5` only.
- `npx convex deploy` (no args) targets **`tremendous-herring-890`**, not the dev mirror, and
  was refused by schema validation on a pre-migration row. The dev push is `npx convex dev
  --once`. Nothing was written to that deployment.
