## Day 1 — Pure tax-report core  `capability: tax-accounting`
- [x] 1.1 `src/lib/domain/tax/report.ts` — `computeTaxReport(input)` pure core:
      `TaxInput { orders: TaxOrder[]; payments: TaxPayment[]; period: {from,to} }`.
      `TaxOrder { orderId, orderType, subtotal, tax, total, status, paidAt, refundedAt,
      dayKey }`. `TaxPayment { orderId, tender, amount (signed), at }`. Returns
      `TaxReport { period, days[], totals, byTender, byOrderType, refunds,
      reconciliation }`. Prague-day bucketing via dayKey; cancelled excluded;
      refunds isolated (negative amount OR refundedAt) into `refunds` bucket, not
      netted. `net === subtotal`, `vat === tax`, `gross === total` per order (stored
      inclusive VAT, never re-derived). `DEFAULT` tenders/types zeroed so missing
      buckets read 0, not undefined.
- [x] 1.2 `src/lib/domain/tax/report.test.ts` — 13 tests: per-day net/vat/gross and
      `net+vat===gross` invariant; refunds isolated (gross != 0 when a refund exists);
      byTender signed-sum (stripe refund reduces stripe, not cash); byOrderType
      count+sum; inclusive endpoint period; empty period is zeroes/nulls, never
      throws; cancelled excluded; single-order day; multi-day totals roll-up;
      assertReconciliation delta 0 for balanced input; delta surfaces a mismatch.
      13/13 green; app tsc clean.

## Day 2 — Convex query + validation  `capability: tax-accounting`
- [x] 2.1 `convex/tax.ts` — `taxReport` query: validates `from<=to` + `YYYY-MM-DD`
      format (throws on malformed); reads settled, non-cancelled `customerOrders`
      with `dayKey` in [from,to] and their `orderPayments`; maps to `TaxInput`;
      calls `computeTaxReport`; returns the report. Convex tsc clean.
- [x] 2.2 `convex/tax.test.ts` — 4 integration tests driving the REAL query handler
      under fakeDb: settled orders within period included; cancelled excluded;
      refund isolated into `refunds` bucket; `from>to` throws before any read.
      4/4 green; convex tsc clean.

## Day 3 — DOCS coverage + full-suite gate  `capability: tax-accounting`
- [x] 3.1 `docs/DOCS/tax-accounting.mdx` — coverage doc: mental model (inclusive VAT,
      Prague day, the three roll-ups, refund isolation, reconciliation invariant),
      spec-coverage table mapping all 3 requirement titles to proofs.
- [x] 3.2 Full-suite gate: full unit suite 361/361 green (344→361, +17 tax tests),
      app+convex tsc clean, oxlint clean on all changed files, openspec valid,
      docs-crossref 3/3 covered 0 dangling. Journal line.
