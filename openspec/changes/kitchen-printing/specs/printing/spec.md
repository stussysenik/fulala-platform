## ADDED Requirements

### Requirement: A kitchen ticket prints when an order hits the board
The system SHALL enqueue a `kitchen_ticket` print job as a consequence of `submitOrder`,
so the kitchen gets paper the moment an order is visible on the board. The job SHALL carry
the order's printable shape (items with qty + note + modifiers, table, daily number, type,
timestamps) and be renderable without reading the order again.

#### Scenario: Submitting an order enqueues exactly one kitchen ticket
- **WHEN** an order is submitted
- **THEN** exactly one `printJobs` row of type `kitchen_ticket` exists for that order
- **AND** its status is `queued`

#### Scenario: A retried submit does not double-print
- **WHEN** `submitOrder` is called twice for the same order (a retry/idempotent replay)
- **THEN** exactly one `kitchen_ticket` job exists
- **AND** the second call returns the existing job's id

### Requirement: A receipt prints when payment settles
The system SHALL enqueue a `receipt` print job as a consequence of settlement
(`markPaid` / `markCashPaid` / `markQerkoPaid`), so a paying guest can get a record. The
receipt SHALL render the settled tender and the folded payment total, not a client-supplied
amount.

#### Scenario: Settling a paid order enqueues one receipt
- **WHEN** an order's payment settles
- **THEN** exactly one `receipt` job exists for that order
- **AND** it is renderable from the order's settlement rows

#### Scenario: A replayed settlement does not double-enqueue a receipt
- **WHEN** the same settlement replays (duplicate webhook / idempotent retry)
- **THEN** exactly one `receipt` job exists

### Requirement: The queue is fairly claimed — no double-print
The system SHALL claim the oldest `queued` job by atomically transitioning it to
`printing`, so two concurrent drainers cannot print the same ticket. A claim is a single
status patch guarded on the prior status; a concurrent claim on the same row loses and gets
the next job instead.

#### Scenario: Two drainers, one job — exactly one wins
- **WHEN** two drainers claim concurrently against one `queued` job
- **THEN** exactly one observes a successful claim and prints
- **AND** the other observes no job (and moves on), not a duplicate print

#### Scenario: claimNextJob is oldest-first
- **WHEN** jobs exist queued at t1, t2, t3 (t1 oldest)
- **THEN** `claimNextJob` returns the t1 job

### Requirement: Failed prints retry, then give up — they do not loop forever
The system SHALL retry a failed job up to `maxAttempts` (default 3), then mark it terminal
`failed`. A `failed` job stays `failed` and does not auto-retry; recovery is a staff
re-print action.

#### Scenario: A transient failure retries
- **WHEN** a job fails with attempts < maxAttempts
- **AND** the drainer runs again
- **THEN** the job is `queued` again with attempts incremented

#### Scenario: Past maxAttempts the job is terminal
- **WHEN** a job fails with attempts == maxAttempts
- **THEN** the job is marked `failed`
- **AND** a further drain does not re-queues it

### Requirement: Rendering is pure, width-parameterized, and alignment-correct
The system SHALL render a kitchen ticket and a receipt to a fixed-width layout parameterized
by paper width (80mm → 40 cols, 58mm → 32 cols). Columns SHALL align at a width, long
lines SHALL truncate (not wrap and not overflow), and the layout SHALL include header
(order number + table + type), items (qty × name, note + modifiers beneath), and footer
(timestamps). Rendering SHALL be a pure function over the printable shape with no Convex or
IO, so it is unit-testable with no database.

#### Scenario: Kitchen ticket renders at 40 cols, aligned
- **WHEN** `renderKitchenTicket(ticket, { width: 40 })` is called
- **THEN** every line is <= 40 chars
- **AND** the item qty/name columns align
- **AND** the header carries the order number and table

#### Scenario: Receipt renders at 32 cols with tender + total
- **WHEN** `renderReceipt(order, payments, { width: 32 })` is called
- **THEN** every line is <= 32 chars
- **AND** the tender and folded total appear

#### Scenario: A long item name truncates, never wraps
- **WHEN** an item name exceeds the width
- **THEN** it is truncated to fit on one line
- **AND** no line exceeds the width

### Requirement: An unconfigured printer is absent, not broken
The system SHALL default to a no-op transport so that no printer hardware is required for the
board, the queue, or the ledger to work. With no printer configured, a drained job still
transitions `queued → printing → done` and the `printed` ledger event is still recorded —
only the physical paper is absent. A configured `EscPosTransport` SHALL be constructed only
when `PRINTER_URL` is set; without it, constructing the ESC transport throws at startup (not
mid-job), so misconfiguration is caught early.

#### Scenario: Drain with no printer configured still completes jobs
- **WHEN** `drainPrintJobs` runs with the default transport
- **THEN** a queued job reaches `done`
- **AND** a `printed` ledger event exists for it

#### Scenario: ESC transport requires PRINTER_URL
- **WHEN** `EscPosTransport` is constructed and `PRINTER_URL` is unset
- **THEN** it throws at construction time

### Requirement: A successful print is a ledger event
The system SHALL append a `printed` ledger event (one per successful job) carrying the
jobType, so "did the kitchen get the ticket" is auditable and queryable independently of the
printer. A print event SHALL NOT mutate order status or board stage.

#### Scenario: A drained-and-printed job records the event
- **WHEN** a job reaches `done`
- **THEN** exactly one `printed` ledger event exists for that order+jobType
- **AND** the order's status and kdsStatus are unchanged by printing

### Requirement: A paper miss is recoverable from the board
The board ticket SHALL expose its latest print status and a "re-print" control that enqueues
a fresh `kitchen_ticket` job (a new generation) without mutating the order. Re-printing is
itself auditable as a new job.

#### Scenario: Re-print enqueues a new job
- **WHEN** staff taps re-print for a ticket
- **THEN** a new `kitchen_ticket` job (distinct id, newer createdAt) is queued
- **AND** the order is unchanged
