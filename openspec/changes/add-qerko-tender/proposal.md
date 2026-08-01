## Why

In Czech restaurants the ordinary way a guest pays is Qerko: they scan the code on the
table, the bill appears in an app they already have, they tip and pay, and no waiter walks
over. Fulala today can take a card through Stripe on the guest's phone, or cash recorded by
staff. Neither is the thing a Prague guest reaches for first, and the gap costs us the one
moment of the meal where friction is most visible — the end.

The dine-in flow already works end to end, so this is the cheapest real improvement
available: it adds no new order type, no new lifecycle, and no new guest journey. It adds
one tender to an axis that `establish-order-types` has already made pluggable.

**This change is blocked on a merchant account and API access** (open item O4). The spec is
written so the work splits cleanly: everything that does not need Qerko's credentials is
built and gated first, behind a feature flag, with a stub rail — and switching the rail on
is configuration, not code.

## What Changes

- **Scholar pass first.** Qerko's integration model is not assumed. Before any code, read
  the merchant documentation and record which mode is available to us — a published-bill
  API with a payment callback, or a static per-table code that settles without the POS
  knowing the bill. The two have very different consequences and the choice is a `DECIDE`.
- **MODIFIED `online-payments`** — `qerko` becomes a first-class tender: a bill published
  against an order, a callback that settles it, an idempotent payment record, and a `paid`
  ledger event. Identical downstream treatment to Stripe, by law.
- **Guest surface** — on the dine-in tracker, "Pay with Qerko" sits beside the card option
  and the counter option. It presents the code or deep link and then waits, live, for
  settlement; it never asks the guest to confirm that they paid.
- **Tips** — Qerko settles a tip alongside the bill. The tip is recorded on the payment
  record, not folded into the order total, so the order total continues to equal what the
  menu priced.
- **Reconciliation** — the day strip and history separate settled amount from tip, per
  tender, so the close-of-day figure matches the bank.
- **Feature-flagged** — with no credentials configured the option is absent from the guest
  surface and the endpoint refuses, exactly as the Stripe webhook does today.

## Impact

- Affected specs: `online-payments`
- Affected code: `convex/payments.ts`, `convex/paymentState.ts`, `convex/http.ts` (callback
  route), new `convex/lib/qerko.ts`, the guest tracker payment sheet
- Depends on: `establish-order-types` (payments as tenders)
- Blocked on: O4 — merchant account and API access. Everything except the live rail can be
  built and proven against a stub before that clears.
- Out of scope: Qerko on `preorder`, `delivery`, or `retail`. Those are prepaid at order
  time; adding Qerko there is a later decision, not an omission.
