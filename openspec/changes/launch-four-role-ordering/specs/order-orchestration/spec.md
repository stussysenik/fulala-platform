## ADDED Requirements

### Requirement: Enforced order state machine
The system SHALL validate every order status transition against an allowed-transition map
and reject illegal transitions, with the append-only `orderLedger` as the source of truth
and `(status, kdsStatus)` as its projection.

#### Scenario: Legal progression accepted
- **WHEN** an order advances through submit → preparing → ready → served → completed in order
- **THEN** each transition is recorded as a ledger event
- **AND** the projected status reflects the new state

#### Scenario: Illegal jump rejected
- **WHEN** a caller attempts a transition not permitted from the current state (e.g. completed → preparing)
- **THEN** the mutation throws
- **AND** the order state is unchanged

### Requirement: Order cancellation
The system SHALL allow an authorized staff role to cancel a non-terminal order with a
recorded reason.

#### Scenario: Cancel a mid-flight order
- **WHEN** a `waiter`/`manager`/`owner` cancels an order in active/submitted/preparing/ready
- **THEN** the order moves to the terminal `cancelled` state
- **AND** a ledger event captures the reason

#### Scenario: Cannot cancel a finished order
- **WHEN** a cancel is attempted on a `completed` or already-`cancelled` order
- **THEN** the mutation throws
- **AND** the order is unchanged
