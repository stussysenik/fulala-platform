## Context

`establish-order-types` made payment a list of settled tenders (`orderPayments`) with `tender: stripe | qerko | cash`, and proved the lifecycle does not branch on tender. That is the entire rail this change needs: `qerko` is a value of `tender`, and every downstream surface (KDS, board, ledger, command center) already treats a paid order as paid without asking how.

The gap is real and local. A Prague guest's ordinary way to pay is to scan the code on the table, see the bill in the Qerko app they already have, tip, and pay — no waiter walks over. Today Fulala can take a card on the guest's phone or cash recorded by staff. Neither is the thing a guest reaches for first, and the friction lands at the worst moment: the end of the meal.

The dine-in flow already works end to end, so this is the cheapest real improvement available: one tender, no new order type, no new lifecycle, no new guest journey. And it is blocked on a merchant account and API access (open item O4), so the work is deliberately split at the rail boundary: everything that does not need Qerko's credentials is built and gated first, behind a feature flag, with a stub — and switching the rail on is configuration, not code.

The guest tracker already renders a payment sheet (card + counter). Qerko sits beside them. Nothing else moves.

## Goals / Non-Goals

**Goals**
- Settle a `dine_in` order through Qerko with identical downstream treatment to Stripe and cash — same lane, same state, same `dueAt` sort, same ledger events. By law (D4 of `establish-order-types`), nothing branches on tender.
- Settlement comes from the rail, never from the guest. "I paid" is not a state; a verified callback is.
- Tips settle alongside the bill and live on the payment record, not folded into the order total, so the total continues to equal what the menu priced.
- With no credentials configured, the option is absent from the guest surface and the endpoint refuses cleanly — exactly as the Stripe webhook does today.
- Reconciliation separates settled revenue from tips, per tender, so the close-of-day figure matches the bank.

**Non-Goals**
- Qerko on `preorder`, `delivery`, or `retail`. Those are prepaid at order time; adding Qerko there is a later decision.
- Split payment across tenders. It falls out of the `orderPayments` list and is not built here.
- A Qerko merchant dashboard, refund-through-Qerko, or dispute handling. Reconciliation reads the records the callback wrote; it does not initiate rail actions.
- Promoting O4. The scholar pass records the finding and routes the choice; closing it is the user's.

## Decisions

### D1 — A narrow `convex/lib/qerko.ts` interface hides the rail
`publishBill(order) → { reference, code }` and `verifyCallback(req) → { reference, settled, tip } | null`. No Qerko types, URLs, or error shapes leak past this file. The live rail and the stub both satisfy it, so the settlement path, the tests, and the guest surface are written against the interface and never touch a credential.

### D2 — Stub-first, feature-flagged, zero credentials to test
An env flag selects a stub implementation behind the same interface. The whole flow — publish, settle, redeliver, unknown reference, bad signature — is tested green with no account. The live rail lands by swapping the flag and setting `QERKO_*` via `npx convex env set`, never committed in plaintext. Stub-green is stated plainly as stub-green; it is never let to imply a working integration.

### D3 — Settlement is one internal mutation, idempotent on the rail reference
The callback route verifies, then calls one mutation that appends an `orderPayments` row with `tender: "qerko"`, idempotent on the rail reference, and appends the `paid` ledger event. Redelivery is a no-op (exactly one row, exactly one ledger event); an unknown reference and a bad signature are refused before any write. The chain still verifies afterward.

### D4 — Tips live on the payment record, not the order
A payment record carries `amount` (settled) and `tip`. The order total is untouched, so it continues to equal the server-computed price. Day-strip and history fold revenue without tips, per tender, so the two never mix.

### D5 — The guest surface waits on the live query; it never asks "did you pay?"
"Pay with Qerko" presents the code or deep link and then waits on the live query for the settlement to arrive. There is no confirm button and no guest-authored state. A rail-unreachable state names the remaining options in cs/en/zh. The option renders only when credentials are configured; otherwise nothing on the surface refers to Qerko.

## Risks / Trade-offs

- **The live rail is not proven by this change.** Everything except the publish/verify against Qerko's real endpoints is built and gated against the stub. The live rail is `PROVISION`-blocked on O3/O4; the handoff between "stub-green" and "live-green" is a deliberate, named step, not a blurred one.
- **Callback authentication is only as strong as the shared secret / signature scheme the scholar pass uncovers.** D1 keeps it behind one file so the verification path is the only thing that changes if the scheme differs from assumption.
- **Tips are a new field on a reconciliation surface the owner has not yet seen.** The split is unit-tested over a mixed day; the day-strip rendering is a `REVIEW` sitting.

## Migration Plan

1. Scholar pass (tasks 0.1–0.4): read the merchant docs, record the integration mode and the gaps, write a `proposed` decision, confirm O4. If absent, tasks 3 and 5.x are `PROVISION`-blocked; everything else proceeds.
2. `convex/lib/qerko.ts` interface + stub; unit-test against the stub green with zero credentials.
3. Callback route + internal settlement mutation; red-first idempotency test; ledger chain verifies.
4. Guest surface: Qerko beside card/counter, live-query wait, rail-unreachable state, cs/en/zh.
5. Reconciliation: revenue/tips split per tender, unit-tested.
6. Live rail (O4-cleared only): set credentials, register the callback URL, verify a real signed callback.

## Open Questions

- **O4 — merchant account and API access.** Blocks the live rail; the scholar pass (D1) records what is available and routes the mode choice to a `DECIDE` sitting.
- **Integration mode.** Published-bill-with-callback vs. static per-table code have very different consequences; the scholar pass decides, it is not assumed.
- **Qerko on prepaid order types.** Out of scope here; a later decision, not an omission.
