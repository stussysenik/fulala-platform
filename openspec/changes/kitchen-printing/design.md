# Design — kitchen-printing

The board (`convex/kds.ts`) is a pure *display* today: tickets flow in and out, stages
advance, the ledger records everything, but no effect leaves the system. The kitchen needs
paper — a ticket the moment food must be fired, a receipt the moment money settles — and the
owner needs to know, auditably, that the kitchen *got* the ticket. `kitchen-printing` is the
dispatch half of the board: board events **enqueue** a job, a drainer **claims and prints**
it, and the ledger records the print.

The design problems are: **when to print** (without double-printing on a retry), **fair
claiming** (two drainers must not print the same ticket), **graceful hardware absence** (no
printer configured must not break the board or throw), and **auditable outcome** (did this
ticket reach paper). The device surface (which printer, 80mm vs 58mm) is a transport
concern and does not touch any of these.

## 1. Print is a consequence, never a source of truth

The order, its board stage, and the ledger are the truth. A print job is a *request to
produce a side effect* (paper) and a record that the request was attempted. Printing never
mutates an order, never advances a stage, never writes money. The ledger gains a
`printed` event (one per successful job) so "the kitchen got the ticket" is queryable, but
a ticket's place on the board does not depend on its print status. If the printer is down,
the board still works — the job is `failed`, retry-bounded, and the staff re-print button
on the board recovers it.

## 2. When a job is enqueued

A job is a `(orderId, jobType)` pair, where `jobType ∈ { kitchen_ticket, receipt }`. It is
enqueued as a *consequence* of a board event, by the code that already owns that event:

| Board event                         | Where today            | Job enqueued        | Why                                   |
| ----------------------------------- | ---------------------- | ------------------- | ------------------------------------- |
| Order submitted (hits the board)    | `submitOrder`          | `kitchen_ticket`    | kitchen must fire the food            |
| Ticket advances a stage             | `kds.advance`          | `kitchen_ticket` (optional, re-print) | re-fire on stage change (configurable) |
| Payment settles                     | `markPaid`/receipt     | `receipt`           | guest gets a record                   |
| Staff taps "re-print" on the board  | new `reprint` action   | `kitchen_ticket`    | recover a paper miss                  |

The enqueue is **idempotent** on `(orderId, jobType, generation)`: a generation token is
derived from the triggering event (the submit's `dailyNumber`, the ledger event's `seq`),
so a retried submit or a replayed webhook sees the job already queued and writes nothing.
This is the same idempotency law as `orderPayments.by_reference`.

## 3. The queue and fair claiming

`printJobs` rows carry `status ∈ { queued, printing, done, failed }`, `attempts`, and
`createdAt`. The queue is ordered oldest-first; "oldest" is `createdAt`, which for a ticket
is the moment the order was submitted, so the kitchen prints in the same order the board
displays. The claim is a **status transition**, not a read-then-write race:

```
claimNextJob(jobs): the oldest "queued" job → patch status "queued"→"printing",
                    set claimedAt; a concurrent claim patches the same row and loses
                    (Convex OCC rejects the stale patch) → returns its job or null.
```

Because the transition is a single `patch` guarded on the prior status, two drainers cannot
both win the job — the loser's patch conflicts and re-reads. This is the same OCC pattern as
`orderCounters` / `ledgerHead` / `slotCapacity`, and it is unit-testable as a pure function
(`claimNextJob(jobs, now)`) without the Node runtime.

On success the drainer patches `done` and appends a `printed` ledger event. On failure it
bumps `attempts`; at `maxAttempts` it goes terminal `failed` (and the board shows the
failure + re-print button), otherwise it returns to `queued` for the next drain. The
retry/terminate decision is pure (`shouldRetry(job, cfg)`).

## 4. Rendering is pure and width-parameterized

`src/lib/domain/print/render.ts` has no Convex, no IO. It takes the order's printable shape
(the same shape `listKitchen` returns) plus a `PaperWidth` and returns a fixed-width string
layout:

```
renderKitchenTicket(ticket, { width }): string     ← 80mm (40 cols) default
renderReceipt(order, payments, { width }): string  ← 58mm (32 cols) default
```

Layout rules: a header (brand + order number + table + type badge), the line items in
`qty × name` columns with the per-line `note` beneath, a modifiers line, and a footer
(timestamps, "thank you"). Width is parameterized so one renderer drives both papers; tests
assert column alignment and truncation at each width. The renderer returns text; the
transport decides how text becomes printer bytes (ESC/POS), so rendering is testable with
no printer and the byte encoding is a thin, separate seam.

## 5. The hardware seam is one interface, default no-op

The only effectful line — "bytes leave for the printer" — is behind `PrinterTransport`:

```
interface PrinterTransport { print(text: string): Promise<void> }
EscPosTransport   ← PRINTER_URL set; opens a socket/serial and sends ESC/POS bytes.
                  Gated: constructing it without PRINTER_URL throws, so an
                  unconfigured printer is caught at startup, not mid-job.
NoopTransport     ← default; resolves immediately. Dev/CI prints to the void.
                  Jobs still go queued→printing→done and the ledger still records
                  them, so the whole pipeline is exercisable with no hardware.
```

`drainPrintJobs` is a `"use node"` action (it may open a socket) that: claims the next job
(runs the claim mutation), renders it (pure), calls `transport.print` (the only IO), and
patches `done`/`failed`. It is called by a cron (drain every N seconds) and is idempotent —
draining an empty queue is a no-op. The Node action itself is not unit-runnable (needs the
Node runtime); the logic it orchestrates (claim/render/retry) is all pure and tested
separately, exactly as `createPaymentIntent` is not unit-tested but `priceAndValidateLine`
is.

## 6. Board affordance

The board ticket row exposes its latest print status (queued/printing/done/failed) and a
re-print control. Re-print does not mutate the order — it enqueues a fresh `kitchen_ticket`
job with a new generation (the re-print `createdAt`), so it is a distinct, auditable request.
This makes a paper miss recoverable from the same screen that shows the ticket, with no
escape to a separate tool.
