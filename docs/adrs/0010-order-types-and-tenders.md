---
status: proposed
date: 2026-08-01
decision-makers: user
consulted: Claude
informed: staff
---

# Four order types, three tenders, one spine

## Context and Problem Statement

An order enters the system one of four ways: dine-in (QR at table), preorder (ahead, paid now), delivery (to address, paid now), retail (packaged goods from stock). It is paid one of three ways: Stripe, Qerko, cash. How do we model this without multiplying the lifecycle by the payment rails?

## Decision Drivers

- One order lifecycle, one board, one ledger — no branching on tender
- Order type and tender must be independent axes
- The kitchen sees one queue, not four
- Future order types (catering, wholesale) should not require new flows

## Considered Options

1. **Model each combination as its own flow** — dine-in-stripe, dine-in-cash, preorder-stripe, etc. 12 combinations.
2. **Model order type and tender as independent fields** — one lifecycle, one board, tender is a payment concern only.
3. **Model everything as one "order" with flags** — lose the ability to distinguish fulfillment needs.

## Decision Outcome

Chosen option 2: `orderType` (dine_in, preorder, delivery, retail) and `tender` (stripe, qerko, cash) are independent fields on the same order. The lifecycle is parameterized by order type (e.g., retail skips `preparing`), but never by tender.

## Consequences

- Good: One lifecycle, one board. Adding a new tender requires zero order-model changes.
- Good: The kitchen never branches on payment.
- Bad: Some combinations are nonsensical (retail + dine-in QR) and must be rejected server-side.
- Neutral: Fulfilment (`eat_in` vs `takeaway`) is a separate boolean, not an order type.

## Confidence

0.85 — proposed, awaiting user promotion.
