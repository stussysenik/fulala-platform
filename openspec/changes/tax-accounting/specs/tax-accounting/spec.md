## ADDED Requirements

### Requirement: A pure tax-report core computes net/VAT/gross per Prague day
The system SHALL provide a pure `computeTaxReport(input)` that, given a set of
settled orders (each with `orderType`, `subtotal`, `tax`, `total`, `paidAt`,
`refundedAt`, `payments[]`) and a Prague-timezone period `{from,to}` (dayKeys
inclusive), returns a breakdown **per Prague calendar day** of net (base), VAT,
and gross — using the per-order `tax` field already stored at settlement (the
VAT-inclusive math), never re-deriving VAT from totals. Refunds (negative payment
amounts, or `refundedAt`) are summed into a separate `refunds` bucket and are NOT
netted silently into gross. The result also carries `byTender` (stripe/qerko/cash)
and `byOrderType` (dine_in/preorder/delivery/retail) roll-ups.

#### Scenario: Net/VAT/gross add up per day for inclusive VAT
- **WHEN** a day has two paid orders, each `total=1120` `tax=120` `subtotal=1000`
  (12% inclusive)
- **THEN** that day reports `net=2000 vat=200 gross=2240`
- **AND** `net + vat === gross`

#### Scenario: Refunds are isolated, not silently netted
- **WHEN** a day has one paid order (gross 1120) and one refunded order (gross 1120)
- **THEN** `gross` reflects the paid order (1120) and `refunds.gross` is 1120
- **AND** the period gross is NOT reported as 0

#### Scenario: byTender sums signed payment amounts per tender
- **WHEN** a day has a stripe payment of 1120, a cash payment of 500, and a stripe
  refund of −200
- **THEN** `byTender` reports stripe=920, cash=500 (sum of signed amounts)

#### Scenario: byOrderType counts and sums per order type
- **WHEN** a day has two `dine_in` orders (gross 1000, 500) and one `delivery`
  order (gross 800)
- **THEN** `byOrderType.dine_in = {count:2, gross:1500}` and
  `byOrderType.delivery = {count:1, gross:800}`

#### Scenario: The period is inclusive of both endpoints and Prague-zoned
- **WHEN** `from="2026-08-01"` and `to="2026-08-03"`
- **THEN** orders with dayKey 2026-08-01/02/03 are included, 2026-07-31 and
  2026-08-04 are excluded

### Requirement: A Convex query exposes the tax report scoped by dayKey
The system SHALL expose `taxReport({from, to})` as a Convex query that reads the
`customerOrders` (settled, non-cancelled) and their `orderPayments` whose
`paidAt` falls within the period, feeds them to the pure core, and returns the
report. `from`/`to` are `YYYY-MM-DD` Prague dayKeys and are validated
(`from <= to`, both match the day format). Cancelled orders are excluded.

#### Scenario: Settled orders within the period are included
- **WHEN** `taxReport({from,to})` runs over a day with two paid orders
- **THEN** the report's `orderCount` is 2 and gross equals their summed totals

#### Scenario: Cancelled orders are excluded
- **WHEN** a period contains one paid order (gross 1000) and one cancelled order
  (gross 500)
- **THEN** the report gross is 1000 and `orderCount` is 1

#### Scenario: An invalid range (from > to) is rejected
- **WHEN** `taxReport({from:"2026-08-10", to:"2026-08-01"})` is called
- **THEN** it throws a validation error before querying

### Requirement: VAT figures use the stored inclusive tax, never re-derived
The report SHALL use each order's stored `subtotal`/`tax`/`total` as the source of
truth for the VAT return. `net + vat === gross` MUST hold for every day and for the
totals — the invariant the accountant files against. The pure core SHALL expose
`assertReconciliation(report)` that returns the per-day and totals deltas so a test
(and a future UI) can prove the books balance to the haléř.

#### Scenario: assertReconciliation is zero for a balanced day
- **WHEN** a day's orders all satisfy `subtotal + tax === total`
- **THEN** `assertReconciliation(report).totals.delta === 0`
