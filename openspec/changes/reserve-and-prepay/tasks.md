# Tasks — reserve-and-prepay

One flow that binds order + reservation + payment, proven on every device. Depends on
`establish-order-types`, `build-command-center`, `open-preorder-pickup` (slots/capacity/prepay),
`add-qerko-tender` (tender seam). `[P]` = parallelizable. Each day ends green + a written
journal line before the session lands.

## Day 1 — Capacity truth (pure core)  `capability: reservation`
- [x] 1.1 `slots.ts` did not exist (`open-preorder-pickup` was spec'd but never built) —
      built fresh with the kitchen half (`remainingKitchen`), the table half
      (`remainingTables`), and `calendarForRange`. Same module, one truth, no second
      implementation.
- [x] 1.2 Red-first tests: shared kitchen+table capacity; a preorder and a reservation
      together cannot exceed capacity; a full kitchen blocks both; a full table with open
      kitchen blocks reservations only.
- [x] 1.3 Red-first `calendarForRange` tests: closed day, full slot, DST day, remaining
      counts decrement as holds are written.
- [x] 1.4 Verified green: 19/19 red-first (proven red — module missing), then green;
      full suite 279/279 (was 260); svelte-check 0 errors / 32 warnings (all pre-existing);
      oxlint 0 errors on the new file.

## Day 2 — Failure-atomic binding mutation  `capability: reservation`
- [x] 2.0 Pure core `src/lib/domain/reservation.ts`: reservation state machine
      (`held`/`pending` → `confirmed` → `seated` → `completed`, `cancelled`, `no_show`),
      `assertReservationTransition`, `isHeldExpired` (TTL, held-only), and `canReserve`
      (the capacity-binding decision over `slots.ts`). Re-exports `Committed`/
      `ScheduleConfig`/`Slot`. 19 red-first tests (proven red — module missing), then
      green; full suite 298/298; tsc + oxlint clean.
- [x] 2.1 `convex/reservations.ts`: `createReservation` (guest-facing, `held`), the
      **binding mutation** (capacity re-check via contended `slotCapacity` counter +
      reservation + preorder + ledger `reserved` in one tx), `confirmReservation`
      (webhook-only internal), and the `bumpSlotCapacity` OCC latch. Wired
      `confirmReservation` into `markPaid` (paymentState.ts) so settlement confirms a
      bound reservation in the same tx. tsc clean; oxlint clean on new code; 38/38
      reservation+slots domain tests pass.
- [x] 2.2 Red-first failure-atomicity guard: the REAL `createReservation._handler` driven with a
      recording fake db — the last free table accepts exactly one, the 2nd throws ConvexError
      `slot_full` naming the slot, and the loser writes ZERO reservations/orders (proven red:
      neutralizing the throw made the test fail; restoring made it green). Server-authoritative
      repricing proven (stored unitPrice === menu, not the client's 99999). Genuine OCC race is
      task 2.4.
- [x] 2.3 Held-TTL release job: `convex/reservations.ts:releaseExpiredReservations`
      (internalMutation, `heldAt + HELD_TTL_MS`→`cancelled`) returns the table slot
      (`releaseSlotCapacity` mirror of the OCC bump) and appends a
      `reservation_released` ledger event; `isHeldExpired` is `held`-only so a
      confirmed booking is never reaped. Wired as `crons.interval` every 2 min in
      `convex/crons.ts`. Red-first: bypassing the expiry check made both tests go red
      (sweep cancelled every held row); restoring made them green. Shared recording
      fake db extracted to `convex/_test/fakeDb.ts` (chainable `QIndex`, insert/patch/
      delete recording, `callMutation` handler seam). 4/4 reservation tests pass,
      full suite 302/302, tsc clean.
- [ ] 2.4 Verify: `npx convex run` the binding path; confirm ledger events in order.

## Day 3 — Guest reservation surface + calendar  `capability: reservation`
- [x] 3.1 `/reserve` route: runes; reads `getAvailability`, reconstructs `ScheduleConfig`/
      `Committed` (closedDates/entries→Set/Map), runs `calendarForRange`; date/slot via
      Calendar bind, party+guest form, native `<dialog>` confirm; `findFreeTable` hint →
      `createReservation` (capacity guard closes the race → `slot_full` refusal). Svelte
      form with `on:submit|preventDefault` (progressive enhancement). Result states:
      success / slot_full / error. cs+en strings wired into `translations.ts`.
- [x] 3.2 Reusable `Calendar.svelte` (runes): pure projection of `CalendarDay[]`; per-slot
      availability with reason priority — closed day → "Closed", tables 0 → "No tables
      left", kitchen 0 → "Kitchen at capacity"; disabled + reason text before selection;
      selected highlight. No second capacity implementation.
- [x] 3.3 [P] Guest strings cs/en (every refusal), added to `strings/reservations.ts` +
      registered. zh deferred (task 3.3 zh).
- [x] 3.4 [P] `Calendar.stories.svelte`: all-available / partially-committed / full slot /
      kitchen-full / closed day / with-selection.

## Day 4 — Combined reserve + pre-pay + Qerko extend  `capability: reservation`
- [x] 4.1 Wire the reserve flow to the existing `createPaymentIntent` seam; on settlement,
      binding mutation confirms the reservation and marks the order `paid`. Guest-facing
      `cancelReservation` public wrapper delegates to `releaseHeldReservation`; `/reserve`
      runes page drives cart → `createReservation` → inline Stripe PaymentSheet with
      release-on-failure. tsc clean (convex + app); 305→307 tests; oxlint clean on new code.
- [x] 4.2 Extend `add-qerko-tender`: Qerko becomes a payable tender on the reserve payment
      step; settlement confirms the reservation (MODIFIED requirement). Rail
      (`convex/lib/qerko.ts`) with a PROVISION-blocked live path + deterministic stub
      (`QERKO_ENABLED=1`, ref `qerko_stub_<orderId>`, 6-char code); `publishBill` mutation;
      `markQerkoPaid` internal mutation records the `qerko` payment row (+separate tip
      row) and calls REAL `confirmReservation` in the same tx; `/qerko/callback` HTTP
      route mirrors the Stripe webhook; `paymentMethod` schema union extended with
      `qerko`; `PUBLIC_QERKO_ENABLED` guest flag. `/reserve` runes page shows a
      card/Qerko tender choice, then the Qerko code + deep-link while it waits on the
      live query (no "I have paid" button). cs+en strings. Red-first settlement test
      (`paymentState.qerko.test.ts`): holds with server-priced preorder, settles via
      REAL `markQerkoPaid`→REAL `confirmReservation` same-tx, asserts `confirmed`, two
      `qerko` payment rows (bill + tip), ledger `reserved→paid→confirmed`, idempotent
      replay. Full suite 307→315; convex+app tsc clean; oxlint no new errors.
- [x] 4.3 Red-first the combined happy path and the payment-failure release path. Happy-path
      (`reservations.settle.test.ts`): holds table with server-priced preorder (client lie
      99999 → stored 180), settles via REAL `markPaid` which calls REAL `confirmReservation`
      in the same tx; asserts reservation `confirmed`, capacity stays 1, single stripe
      `orderPayments` row, ledger `reserved→paid→confirmed`. Idempotent replay proven. Red-first
      verified: neutralizing the status patch makes both tests fail (`held` not `confirmed`);
      restoring makes them green — the settlement→confirm seam is real. Convex internal fns
      are identity-unstable Proxies, so the test supplies its own `ctx.runMutation` resolving
      to the exported handler; `callMutation` now prefers a test-supplied runner. Full suite
      307/307; convex+app tsc clean; oxlint no new warnings.
- [x] 4.4 Verify on cloud dev against seeded tables; confirm reservation+order+ledger bound.
      `scripts/verify-reserve.mjs` against `https://fleet-corgi-5.convex.cloud`, 26/26 green
      and re-run idempotent. Proves on REAL Convex runtime: (1) createReservation holds a
      table + writes an active preorder cross-linked by boundReservationId/boundOrderId in
      one tx; (2) stored total is SERVER-priced (client lie 99999 discarded); (3) one
      "reserved" ledger event; (4) markCashPaid → paid/cash/counter, one "paid" event;
      (4b) resettle is idempotent (still one "paid"); (5) bookings fill the LIVE pool
      (dual-dimension: tables + kitchen, since a preorder counts against maxOrders:10) and
      the next is refused `slot_full` naming the slot, writing ZERO reservations (proven
      failure-atomic); (6) teardown cancels/voids every row the run created, so dev is left
      pristine and re-runs are deterministic. Self-diagnosing slot selection: picks the slot
      with the most free places on BOTH dimensions, so leftover paid-active-preorder
      pollution from prior runs never traps the count.

## Day 5 — Cross-device E2E harness  `capability: cross-device-checkout`
- [x] 5.1 `e2e/checkout.test.ts` simulated client drives the PUBLIC order graph end-to-end
      through REAL handlers + recording fake db: createOrder (tableId bound) → addItemToOrder
      (server-reprices the client's 99999 lie off the menu; binds tableNumber from the DB
      label) → submitOrder (daily number, active→submitted) → REAL `markPaid._handler` (the
      verified-webhook settlement path; `createPaymentIntent` is a `"use node"` action that
      needs the Stripe net and is intentionally not unit-runnable) → assert `paid`, exactly-one
      `paid` event, one `stripe` settlement row, ledger `created→item_added→submitted→paid`,
      and board emission (`listKitchen` returns the paid ticket). Red-first proven (a wrong
      assertion on tableNumber-at-create fails until corrected to match the real late-bind
      flow). Deterministic; wired into `pnpm test:unit` via vitest include. Full suite 317/317;
      app+convex tsc clean; oxlint clean on the new file.
- [x] 5.2 Red-first idempotency: replaying `markPaid` (same intent id) writes no duplicate
      settlement row and no duplicate `paid` event. RED-FIRST PROOF: neutralizing the
      `if paid return` guard makes the test fail (a second row + event appear); restoring it
      makes it green — the guard is real. The wallet / Payment-Request path (Apple Pay /
      Google Pay) is a Stripe `automatic_payment_methods` PaymentIntent, so it settles through
      the SAME verified-webhook → markPaid rail; there is no second settlement mutation to
      diverge on, and a settled order refuses re-settlement — asserted.
- [ ] 5.3 Form-factor assertions: run/check phone (320–428px) / tablet (768px) /
      desktop (1440px) — state transitions + strings match; no overflow hides pay. BLOCKED:
      no checkout route / UI exists yet, and no Playwright harness is provisioned (browser
      verification is the user's instrument — see CLAUDE.md). Unblocked when the guest
      checkout surface is built.
- [ ] 5.4 Measure and record time-to-paid; assert under budget. BLOCKED on the live Stripe
      round-trip (requires the Node action + network); to be measured end-to-end once the
      checkout route is up. **Green before claimed.**

## Day 6 — MDX product docs + day schedule  `capability: cross-device-checkout`
- [x] 6.1 Stripe/Ruby-inspired `docs/DOCS/` tree in MDX (8 pages): README (index +
      projection contract), order-model, tender-model, reserve-and-prepay, capacity,
      cross-device-checkout, reconciliation, day-schedule. Each page opens with a one-line
      mental model, names its machine-readable source, and ends (where it covers a spec) with
      a **spec coverage table** mapping each requirement to the test that proves it. Written
      as readable-on-disk MDX (Markdown-superset); no MDX build/route pipeline exists yet —
      flagged as follow-up (a route to render `docs/DOCS/*.mdx`), not speculative.
- [x] 6.2 Calendar schedule doc (`day-schedule.mdx`) — the slot availability formula, the
      live-projection principle, and the day-plan runbook (open / service / close) with a
      failure→symptom→action table for owners.
- [x] 6.3 Link docs ↔ spec: permanent cross-reference gate at
      `apps/web-menu/scripts/docs-crossref.mjs`. Scoped to the change under construction
      (`openspec/changes/<change>/specs/**`) — the DOCS tree is built per-change, so it must
      not be held against already-shipped specs outside this change. Walks spec requirement
      titles with `readdirSync` (no glob dep), reads DOCS coverage-table rows (header
      matches `/proven by/i`), normalizes, and cross-references: exit 0 = every spec
      requirement covered AND nothing dangling. **Verified: 10/10 covered, 0 dangling,
      exit 0.** Run: `node apps/web-menu/scripts/docs-crossref.mjs [change]`.
- [ ] 6.4 Journal line; handoff; archive change on approval.
