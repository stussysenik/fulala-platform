## Why

The kitchen board (`convex/kds.ts`) is the single live view of what must be cooked, and it
works — tickets flow QR/staff/online → board → `advance` → `complete`, and the ledger
records every stage. But nothing the kitchen *acts on* ever reaches paper. A cook watches a
screen; a ticket that should fire the moment an order is submitted never prints; a guest
who paid never gets a receipt. The board is a display, not a dispatch.

`kitchen-printing` closes that. It is the dispatch half of the board: the moment an order
lands on the board (or settles), a **print job** is enqueued; a drainer claims jobs in order,
renders them for a thermal printer, and pushes them to the configured printer. The moment a
ticket is printed is a ledger event, so "did the kitchen get the ticket" is auditable, not
assumed.

The hardware seam is the *only* thing that needs a real printer. Everything else — the
ticket layout, the queue ordering, the claim/retry concurrency, the decision of *when* to
print, idempotency so a retried submit does not print twice — is pure TypeScript and is unit
tested with no printer present. An unconfigured printer is **absent, not broken**: jobs
queue, the board is unaffected, and nothing throws (the same "rail optional" law the Qerko
tender follows). The first wired printer is an ESC/POS thermal (80mm kitchen / 58mm
receipt), the dominant standard, but the transport is an interface — a second printer type
is a new impl, not a change.

## What Changes

- **NEW `printJobs` queue** (`convex/schema.ts`) — one row per print attempt
  (kitchen ticket or receipt), with status `queued → printing → done/failed`, a bounded
  retry count, and the payload to render. Ordered by `createdAt`; concurrent drainers claim
  via a status transition so two drainers never print the same ticket.
- **Pure renderers** (`src/lib/domain/print/render.ts`) — `renderKitchenTicket` and
  `renderReceipt` turn an order into a fixed-width thermal layout (item columns, qty,
  modifiers/notes, table + daily number, timestamps). Width is parameterized (40/80) so the
  same renderer drives 80mm kitchen and 58mm receipt paper. No Convex, no IO — fully unit
  testable.
- **Pure queue logic** (`src/lib/domain/print/queue.ts`) — `claimNextJob`,
  `nextStatus`, `shouldRetry`. The concurrency-critical part (who gets the next job, when a
  failure retries vs. gives up) is a pure function over a job, so it is tested without the
  Node runtime.
- **`enqueuePrintJob` mutation** (`convex/print.ts`) — idempotent keyed on
  `(orderId, jobType, generation)`, so a retried submit or a double webhook enqueues once.
  Wired into `submitOrder` (kitchen ticket on submit), `kds.advance` (re-print on stage
  change), and settlement (`markPaid`/receipt path → receipt job).
- **`drainPrintJobs` Node action** (`convex/print.ts`) — claims the next queued job,
  renders it, and pushes it to the configured `PrinterTransport`. The transport is the only
  hardware seam: `EscPosTransport` (network/serial ESC/POS, gated behind `PRINTER_URL`) and
  `NoopTransport` (default — marks the job done without hardware, so dev/CI needs no
  printer). Driven by a cron or an explicit "print now" board action.
- **Board print affordance** — the `/admin/board` ticket shows its print status and offers
  a manual re-print (a staff action that enqueues a new job), so a paper miss is recoverable
  from the same screen that shows the ticket.

## Why This Shape

The board already exists and works; this change does not rewrite it, it gives it an output.
The entire decision and ordering surface is pure and tested; the only effectful, untestable
line is "bytes leave for the printer," and that is isolated behind one interface with a no-op
default. Printing is a *consequence* of board events, never a source of truth — the ledger
and the queue are the records; paper is a side effect.
