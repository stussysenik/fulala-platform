## Day 1 — Pure render + queue core  `capability: printing`
- [x] 1.1 `src/lib/domain/print/render.ts` — `renderKitchenTicket(ticket, {width})` and
      `renderReceipt(order, payments, {width})`, pure, width-parameterized (40/32 cols),
      aligned columns, truncate-long-lines, header+items+footer. `PaperWidth` consts
      (`PAPER.kitchen=40`, `PAPER.receipt=32`). `fmtMoney(minor,currency)`. Two-col
      `row(label,value,w)` helper for right-aligned receipt rows; 5-wide qty column.
- [x] 1.2 `src/lib/domain/print/queue.ts` — `claimNextJob(jobs, now)` (oldest-first, returns
      the job to claim or null), `shouldRetry(job, cfg)` (attempts < maxAttempts → requeue
      else terminal), `nextStatus(job, ok)`, `isTerminal(job)`. Pure, no Convex.
      `DEFAULT_QUEUE_CONFIG.maxAttempts=3`.
- [x] 1.3 Tests: `render.test.ts` (10 — alignment + truncation at 40 and 32; header/item/
      note/footer present; long-name truncation; money formatting), `queue.test.ts` (10 —
      oldest-first claim, claim stams claimedAt, retry-then-give-up, terminal stability,
      no-op on non-printing). 20/20 green; app tsc clean on new files.

## Day 2 — Schema + idempotent enqueue + ledger event  `capability: printing`
- [x] 2.1 `convex/schema.ts` — `printJobs` table: `orderId`, `jobType`, `generation`, `status`,
      `attempts`, `maxAttempts`, `payload`, `claimedAt`, `error`, `createdAt`, `updatedAt`.
      Indexes `by_status_created` `[status,createdAt]`, `by_order` [orderId], `by_generation`
      `[orderId,jobType,generation]`.
- [x] 2.2 `convex/print.ts` — `enqueuePrintJob` mutation: idempotent on `by_generation`
      (existing row returned, not duplicated); snapshots the printable payload from the order
      now so the drainer never re-reads a mutable row. Convex tsc clean.
- [x] 2.3 `src/lib/domain/ledger.ts` + schema — added `printed` to the `LedgerAction` union and
      the `orderLedger.action` schema union. Ledger event shape `{ jobType }`.

## Day 3 — Wire enqueue into board events + drain action  `capability: printing`
- [x] 3.1 Wired `enqueuePrintJob` into `submitOrder` (kitchen ticket, gen `tk:<dailyNumber>`)
      and all three settlement paths — `markPaid`/`markQerkoPaid`/`markCashPaid` (receipt,
      gen `rc:<paymentReference>` mirroring `orderPayments`). All best-effort (try/catch) so a
      down printer never fails a submit/settlement.
- [x] 3.2 `convex/printDrain.ts` (`"use node"`) — `PrinterTransport` interface, `NoopTransport`
      (default, absent-not-broken), `EscPosTransport` (TCP raw ESC/POS, throws at construction
      without `PRINTER_URL`). `getPrinterTransport()` resolved once per cold start.
- [x] 3.3 `drainPrintJobs` action: `claimNextJob_` (OCC status-transition mutex), renders the
      snapshotted payload (pure), `transport.print`, `resolveJob` (applies `nextStatus`, appends
      `printed` ledger event only on terminal `done`). Loops to `limit`; stops on empty queue or
      any transport failure (leaves the re-queued job for the next tick). Convex+app tsc clean,
      oxlint clean.

## Day 4 — Board print affordance + full-suite gate  `capability: printing`
- [x] 4.1 `/admin/board` ticket row: print-status chip (none/printing…/printed ✓/print failed,
      state-styled) + "re-print ticket" control always shown; receipt chip + "re-print
      receipt" shown only when `paymentStatus === 'paid'`. Wired to `api.print.reprint`.
- [x] 4.2 `crons.ts` — `drainPrintJobs` wired on a 1-minute interval (`internal.printDrain`,
      limit 32).
- [x] 4.3 Full-suite gate: full unit suite 344/344 green (337→344, +7 `print.test.ts`), app+convex
      tsc clean, oxlint clean on all changed files. NEW `docs/DOCS/kitchen-printing.mdx`
      coverage doc; `docs-crossref.mjs` fixed to read the change's own doc + one coverage doc
      per spec sub-dir (was reading the whole dir → cross-change dangling rows) — verified
      8/8 covered, 0 dangling for kitchen-printing and 10/10 for reserve-and-prepay. Journal
      line. Openspec valid.
