# Tax Accounting

## Why

A restaurant's books depend on a correct, auditable VAT breakdown — net (tax base),
VAT, and gross — per fiscal day, split by how money arrived (stripe/qerko/cash) and
how the order entered (dine_in/preorder/delivery/retail). Fulala already stores the
right inputs at settlement: each order carries `subtotal/tax/total` (12% VAT-inclusive,
computed once in `pricing.ts`), and every payment is a signed row in `orderPayments`
(negative for refunds). But nothing yet rolls those up into the report an accountant
files. Tax accounting is the most load-bearing unbuilt financial slice — it turns the
order spine into the numbers the tax office sees.

## What Changes

- Add a **pure** tax-report core (`src/lib/domain/tax/report.ts`) — `computeTaxReport`
  over a Prague-zoned period — so the VAT math is unit-testable without Convex.
- Add a Convex query `taxReport({from,to})` that reads settled orders + their payments,
  feeds the pure core, and returns the report. Validates its range.
- Tests: pure core (12+) + query integration under fakeDb (4+).
- DOCS coverage doc + crossref gate.

## Impact

- Surfaces: none yet (query only; a UI slice follows). No guest/staff-facing change.
- Tables: none. Reads existing `customerOrders` + `orderPayments`; writes nothing.
- Risk: low. Read-only query over already-settled data; VAT uses the stored `tax`
  field, never re-derived, so the return matches what was charged. Refunds are
  isolated into their own bucket — never silently netted — so gross always means
  "actually collected".
