# Order Orchestration

One order lifecycle for every order type: an enforced, shared transition map validated against
the append-only `orderLedger` (the source of truth, with `(status, kdsStatus)` as its
projection). The KDS is due-time ordered and withholds what is not yet due. Every lifecycle
event carries its order type. Concurrency-safe transitions, cancellation with a reason, and
daily order numbering.

This spec merges the orchestration requirements of `establish-order-types`,
`establish-unified-platform`, and `launch-four-role-ordering`. Where the older changes modeled
the lifecycle as an XState machine with `draft`/`confirmed` states and `source` axes, this
living spec adopts the authoritative ledger-projected transition map from `CANON.md` and
`DECISIONS.md` D5/D10–D15 — one shared map, type-declared skips, `dueAt`-ordered KDS — and
keeps the still-valid requirements (concurrency safety, cancellation, daily numbering,
server-authoritative pricing validation).

## Requirements

### Requirement: Enforced order state machine
The system SHALL validate every order status transition against an allowed-transition map and
reject illegal transitions, with the append-only `orderLedger` as the source of truth and
`(status, kdsStatus)` as its projection. The map SHALL be **one shared map for all order
types**; an order type MAY declare states it skips, and MAY NOT declare a state the map does
not contain.

#### Scenario: Legal progression accepted
- **WHEN** an order advances through submit → preparing → ready → served → completed in order
- **THEN** each transition is recorded as a ledger event
- **AND** the projected status reflects the new state

#### Scenario: Illegal jump rejected
- **WHEN** a caller attempts a transition not permitted from the current state
- **THEN** the mutation throws
- **AND** the order state is unchanged

#### Scenario: Retail skips preparation
- **WHEN** a `retail` order is submitted
- **THEN** it moves directly to `ready` without entering `preparing`
- **AND** the skip is recorded as a ledger event naming the reason `retail: no prep`

#### Scenario: A skipped state cannot be re-entered
- **WHEN** a caller attempts to move a `retail` order into `preparing`
- **THEN** the mutation throws
- **AND** the order state is unchanged

### Requirement: The kitchen queue is due-time ordered and holds what is not yet due
The KDS SHALL order its queue ascending by `dueAt` and SHALL exclude orders whose `dueAt` is
further out than the configured prep lead time, so a preorder placed in the morning does not
occupy the lunch board.

#### Scenario: Morning preorder is not in the lunch queue
- **WHEN** a preorder due at 18:30 exists and the lead time is 45 minutes
- **THEN** at 12:00 it is absent from the active KDS queue
- **AND** at 17:45 it appears at the position its `dueAt` earns

#### Scenario: Dine-in is always due now
- **WHEN** a `dine_in` order is submitted
- **THEN** its `dueAt` is the submit time
- **AND** it enters the active queue immediately

### Requirement: Every lifecycle event carries its order type
The system SHALL include `orderType` in the payload of every ledger event it appends, so
history and trends can be read per type without joining back to the order.

#### Scenario: History filtered by type
- **WHEN** a manager filters order history to `preorder`
- **THEN** the result is derived from ledger events alone
- **AND** the hash chain still verifies over the unfiltered sequence

### Requirement: Concurrency-safe transitions
The system SHALL prevent lost updates when multiple staff act on the same order, using both
transition-legality checks and an optimistic-concurrency token.

#### Scenario: Two staff advance the same order
- **WHEN** two clients submit a transition for the same order with the same expected version
- **THEN** the first write succeeds and increments the order's `stateVersion`
- **AND** the second write is rejected as stale and its client reconciles to the authoritative
  state

### Requirement: Order cancellation
The system SHALL allow an authorized staff role to cancel a non-terminal order with a
recorded reason.

#### Scenario: Cancel a mid-flight order
- **WHEN** a manager cancels an order in active/submitted/preparing/ready
- **THEN** the order moves to the terminal `cancelled` state
- **AND** a ledger event captures the reason

#### Scenario: Cannot cancel a finished order
- **WHEN** a cancel is attempted on a `completed` or already-`cancelled` order
- **THEN** the mutation throws
- **AND** the order is unchanged

### Requirement: Option and pricing validation at submission
The system SHALL re-validate option selections and recompute totals authoritatively at
submission time, rejecting orders with invalid selections. The server is authoritative on
price; a client-supplied total is never trusted.

#### Scenario: Invalid option rejected server-side
- **WHEN** an order is submitted with an option selection not allowed for an item
- **THEN** the backend rejects the submission
- **AND** the client receives a typed validation error identifying the offending line

#### Scenario: Server is authoritative on price
- **WHEN** an order is submitted
- **THEN** unit prices and totals are recomputed from current menu data and the single VAT source
- **AND** client-supplied totals are never trusted

### Requirement: Daily order numbering
The system SHALL assign human-readable daily order numbers that reset per Prague calendar day.

#### Scenario: Per-day sequence
- **WHEN** the first order of a Prague-local day is created
- **THEN** its daily sequence number starts at 1
- **AND** numbering continues sequentially within that day and resets the next day
