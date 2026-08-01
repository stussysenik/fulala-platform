# Tasks — add-qerko-tender

One tender on an axis that already exists. Everything except the live rail is buildable and
provable before credentials arrive. `[P]` = parallelizable.

## 0. Scholar pass — before any code
- [ ] 0.1 Read Qerko's merchant/integration documentation. Record, with the URL and the date read: which integration modes exist, whether a bill can be published from a POS, what the callback carries, how it is authenticated, and how tips are reported.
- [ ] 0.2 Record what the documentation does **not** say, explicitly. A confident gap is a lie.
- [ ] 0.3 Write the finding into `docs/DECISIONS.md` as a `proposed` decision: which mode we integrate, with confidence. Route the choice to the `DECIDE` sitting.
- [ ] 0.4 Confirm O4 status — merchant account and API access. If absent, tasks 3 and 5 are `PROVISION`-blocked and everything else still proceeds.

## 1. Rail boundary — capability `online-payments`
- [ ] 1.1 `convex/lib/qerko.ts` — a narrow interface: `publishBill(order) → { reference, code }`, `verifyCallback(req) → { reference, settled, tip } | null`. No Qerko types leak past this file.
- [ ] 1.2 A stub implementation behind the same interface, driven by an env flag, so the whole flow is testable with no account.
- [ ] 1.3 [P] Unit-test the interface against the stub: publish, settle, redeliver, unknown reference, bad signature.
- [ ] 1.4 Verify: tests green with zero credentials configured.

## 2. Settlement path — capability `online-payments`
- [ ] 2.1 Callback route in `convex/http.ts`, verifying before acting; refuse with "not configured" when credentials are absent, matching the existing Stripe endpoint's behaviour.
- [ ] 2.2 Internal mutation appending an `orderPayments` row with `tender: "qerko"`, idempotent on the rail reference.
- [ ] 2.3 Append the `paid` ledger event; assert the chain still verifies.
- [ ] 2.4 Add `tip` to the payment record; assert the order total is unchanged by any tip.
- [ ] 2.5 Verify: red-first test that a second delivery of the same callback creates no second row and no second ledger event.

## 3. Live rail — `PROVISION`-blocked on O4
- [ ] 3.1 Set `QERKO_*` credentials via `npx convex env set` on the dev deployment; never commit them in plaintext.
- [ ] 3.2 Register the callback URL `<deployment>.convex.site/qerko/callback` with the merchant account.
- [ ] 3.3 Verify: the endpoint returns "not configured" before keys and verifies a real signed callback after.

## 4. Guest surface
- [ ] 4.1 Add Qerko beside card and counter on the dine-in tracker payment sheet; render only when configured.
- [ ] 4.2 Present the code or deep link, then wait on the live query — never a "I have paid" button.
- [ ] 4.3 Rail-unreachable state names the remaining options, in cs/en/zh.
- [ ] 4.4 Built with runes and platform elements; if any dependency is added, record it in `docs/DECISIONS.md` with what it beat.
- [ ] 4.5 Verify: `pnpm check` green; hand the served URL over — the payment-sheet look is a `REVIEW` sitting.

## 5. Reconciliation
- [ ] 5.1 Day strip and `/admin/history` separate settled revenue from tips, per tender.
- [ ] 5.2 [P] Unit-test the split over a mixed day: card, cash, Qerko with and without tips, one refund.
- [ ] 5.3 Verify: the day's settled total equals the sum of payment records, and tips are excluded from revenue.

## 6. Close
- [ ] 6.1 `pnpm check`, `pnpm lint`, `pnpm test` green; counts recorded.
- [ ] 6.2 State plainly what was proven against the **stub** versus against the **live rail**. Do not let a stub-green suite imply a working integration.
- [ ] 6.3 Append one line to `docs/journal.md`.
- [ ] 6.4 Close or update O4 in `docs/DECISIONS.md`.
