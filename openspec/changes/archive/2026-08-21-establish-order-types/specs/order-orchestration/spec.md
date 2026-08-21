## MODIFIED Requirements

### Requirement: Enforced order state machine
The system SHALL validate every order status transition against an allowed-transition map
and reject illegal transitions, with the append-only `orderLedger` as the source of truth
and `(status, kdsStatus)` as its projection. The map SHALL be **one shared map for all
order types**; an order type MAY declare states it skips, and MAY NOT declare a state the
map does not contain.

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

## ADDED Requirements

### Requirement: The kitchen queue is due-time ordered and holds what is not yet due
The KDS SHALL order its queue ascending by `dueAt` and SHALL exclude orders whose `dueAt`
is further out than the configured prep lead time, so a preorder placed in the morning does
not occupy the lunch board.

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
