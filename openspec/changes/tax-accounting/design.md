# Tax Accounting — Design

## Model

The VAT return needs, per fiscal day and in total:

- **net** (tax base) + **vat** + **gross** — with `net + vat === gross` holding to the
  haléř. Fulala prices are VAT-inclusive (12%, `ACTIVE_VAT_CONFIG`), so the order's
  stored `subtotal/tax/total` *is* the breakdown; the report must never re-derive VAT
  from gross (rounding would drift and the accountant's reconciliation would break).
- **byTender** — signed sum of `orderPayments.amount` per tender. Negative amounts
  (refunds) reduce their tender bucket; this is the cash-drawer / payout
  reconciliation.
- **byOrderType** — count + gross per order type.
- **refunds** — orders with `refundedAt` OR a negative payment, isolated into their own
  bucket, NOT netted into gross. Gross always means "collected".
- **reconciliation** — `net + vat − gross` per day and in total; must be 0 for filed books.

## Pure core

```
computeTaxReport(input: TaxInput): TaxReport
assertReconciliation(report): { days: {dayKey, delta}[], totals: {delta} }
```

- Filters to orders that are settled (`paidAt != null`) and not cancelled, within
  `[period.from, period.to]` inclusive (dayKey string compare is lexical = chronological
  for `YYYY-MM-DD`).
- Refund detection: an order is a refund if `refundedAt != null` OR its payments sum < 0.
  Refund orders roll into `refunds`, not the day's gross/net/vat.
- Buckets each non-refund order into `days[dayKey]`; sums net/vat/gross; increments
  byOrderType count+sum; adds each payment's signed amount into byTender[gross] and a
  vat estimate (`includedVat(|amount|)`) so byTender also reconciles.
- Totals = roll-up of days + refunds. All tender/type buckets default to 0.

## Convex query

`taxReport({from, to})`:
1. Validate `from`/`to` match `^\d{4}-\d{2}-\d{2}$` and `from <= to` (throw otherwise).
2. Read `customerOrders` where `status != 'cancelled'` and `paidAt` within the period's
   Prague-day bounds; for each, read `orderPayments` by `by_order`.
3. Map to `TaxInput`; call `computeTaxReport`; return.

Server role-gating is deferred — matches the existing `orderAnalytics` read queries,
which gate at the route, not the query. A follow-up can add `requireRole`.

## Files

- `src/lib/domain/tax/report.ts` — types + pure core + reconciliation.
- `src/lib/domain/tax/report.test.ts` — pure tests.
- `convex/tax.ts` — query.
- `convex/tax.test.ts` — integration tests (fakeDb, real handler).
- `docs/DOCS/tax-accounting.mdx` — coverage doc.
