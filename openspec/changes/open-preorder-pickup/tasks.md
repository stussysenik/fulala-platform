# Tasks — open-preorder-pickup

The first order type that makes money before the guest arrives. `[P]` = parallelizable.
Logic is red-first: pure functions are tested before any Convex or UI code exists. This
change EXTENDS the existing `src/lib/domain/slots.ts` (slots) and
`src/lib/domain/orderStateMachine.ts` (lifecycle) — it does not re-create them, and it does
not add XState.

## 0. Pre-flight
- [ ] 0.1 Decide O6 (how far ahead, slot interval) and O7 (cancellation/refund) — write both
      into `docs/DECISIONS.md` before any slot code. A `DECIDE` sitting.
- [ ] 0.2 Grep-prove `dueAt` and pay-before-prepare are live from `establish-order-types`.
- [ ] 0.3 Confirm `sync-live-menu`'s `availableItems()` query exists — the guest flow reads
      it, not a stale menu.
- [ ] 0.4 Read the existing `src/lib/domain/slots.ts` and `orderStateMachine.ts` — this
      change adds preorder-specific behavior to both (slot item-count capacity, DST-correct
      generation, `nearestAvailable`; preorder states `scheduled`/`admitted`/`pulled_forward`/
      `noshow` to the adjacency map). Confirm the existing tests still pass after extension.
- [ ] 0.5 Create `src/lib/effect.ts` — the pure-functional side-effect wrapper the retriable
      paths use (payment, stock, slot/QR writes). Retry with exponential backoff + timeout
      per attempt + typed error. Pure policy, the shell supplies the fallible op.

## 1. Extend the pure slot core — capability `preorder`
- [ ] 1.1 In `src/lib/domain/slots.ts`, add the preorder-specific behaviors to the existing
      module: item-count capacity alongside order-count capacity, DST-correct
      `generateSlots` against operating hours (not a hardcoded 24h), and a
      `nearestAvailable(slots, refused, n)` projection the loser-helped path reads from. Keep
      every function pure — zero Convex/Svelte imports, same input → same output, no
      mutation. Do not duplicate `generateSlots`/`remainingKitchen`/`remainingTables`.
- [ ] 1.2 Red-first tests ADDED to `slots.test.ts`: closed day yields none; cutoff removes the
      imminent slot; capacity counted in orders AND in items; a slot exactly at the cutoff
      boundary is excluded (define boundary: `< cutoff`); DST day yields the correct count; a
      fully booked day yields none available.
- [ ] 1.3 Test: `nearestAvailable` returns up to n slots after the refused one, skipping
      full/closed, and never returns the refused slot itself.
- [ ] 1.4 Test: all functions are pure — same input, same output, no mutation.

## 2. Extend the order lifecycle machine — capability `preorder`
- [ ] 2.1 In `src/lib/domain/orderStateMachine.ts`, add the preorder states `scheduled`,
      `admitted`, `pulled_forward`, `noshow` to `ALLOWED_TRANSITIONS` and wire `nextStatus`
      to walk through them. A paid preorder enters at `scheduled` (never `active`). The
      admission predicate `admissionOpen(dueAt, prepLeadMinutes, now)` is a NEW pure
      function in this module (the shell, not the core, calls it to decide when to offer
      admission). No Convex imports.
- [ ] 2.2 Red-first test: `scheduled → admitted` is blocked before lead time via
      `admissionOpen`, permitted at and after. `scheduled → served` throws via
      `assertTransitionForType`. `scheduled → pulled_forward` is permitted and does not
      change `dueAt`.
- [ ] 2.3 Test: `noshow` reachable only from `scheduled`/`admitted` after the no-show
      window; `completed` terminal; a terminal state has no legal exits.
- [ ] 2.4 Test: every transition emits a ledger-event-shaped object with `orderType`,
      `from`, `to`, `at`, `reason`.

## 3. Convex slot layer — capability `preorder`
- [ ] 3.1 `convex/settings.ts` — opening hours per weekday, closure dates, slot interval,
      per-slot capacity (orders + items), cutoff minutes, prep lead minutes, no-show window.
      One place.
- [ ] 3.2 `convex/slots.ts` — `availableSlots(day)` query built on the extended pure core,
      counting against existing paid preorders. Returns slots with `remaining` and `reason`
      (full / closed / cutoff / available).
- [ ] 3.3 `convex/orders.ts` — the `preorder` branch of `assertCapacity`: re-check the slot
      inside the same mutation that writes the order. On failure, throw with
      `nearestAvailable` in the payload. Atomic: the read-check-write is one transaction.
- [ ] 3.4 Test (mocked DB): the race — two submits for the last place yield exactly one
      order and one consumed slot; the loser's error names alternatives.

## 4. Guest flow — capability `preorder`
- [ ] 4.1 `src/routes/order/preorder/+page.svelte` — order type is preorder; collect items
      (from `availableItems`), slot, fulfilment, contact name + phone. Runes for cart
      state; SvelteKit form actions layered on the existing `orders.submitOrder` mutation so
      the flow completes without JS.
- [ ] 4.2 Slot picker reads `availableSlots` live; full/cut-off/closed slots render
      unavailable with the reason before selection.
- [ ] 4.3 Pay before the order is written — Stripe Payment Element, existing seam. On
      failure nothing is held and the guest is told.
- [ ] 4.4 [P] All guest strings in cs/en/zh (extends the existing `src/lib/i18n`
      dictionary to add `zh`), including every refusal.
- [ ] 4.5 Verify: `pnpm check` green; hand over the served URL — look and copy is a
      `REVIEW` sitting.

## 5. Kitchen hold, pull-forward, no-show — capability `order-orchestration`
- [ ] 5.1 KDS admits a paid preorder at `admissionOpen`; before that the command center
      shows it `scheduled`. The admission is driven by the extended lifecycle machine, not a
      cron guessing.
- [ ] 5.2 Pull-forward action on the command center fires the `pulled_forward` transition;
      `dueAt` unchanged; ledger event recorded.
- [ ] 5.3 No-show: a scheduled effect (`effect.ts` + `convex/crons.ts` interval) marks
      preorders past their no-show window as `noshow`. It does NOT complete them.
- [ ] 5.4 [P] Unit-test `admissionOpen` at every boundary, including exactly at lead time.

## 6. Arrival — capability `command-center`
- [ ] 6.1 Find an order from the command center by daily number or contact name.
- [ ] 6.2 Eat-in arrival binds the order to a table (reads the floor plan's `tables`).
      Collection arrival completes it as a handover. Both are ledger events.

## 7. Verify end-to-end — capability `preorder`
- [ ] 7.1 `pnpm check` green; all slot, lifecycle, capacity, and admission tests green.
- [ ] 7.2 Manual: place a preorder 6h out — confirm it is absent from the KDS and present
      on the command center as `scheduled` in the same tick. Advance the clock (or set a
      short lead time) and confirm it enters the queue at the right moment.
- [ ] 7.3 Manual: race two submits for the last place; confirm one succeeds, one is
      refused with alternatives, no double charge.
