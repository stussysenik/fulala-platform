## ADDED Requirements

### Requirement: Unified order lifecycle state machine
The system SHALL model the order lifecycle as one explicit state machine (implemented in XState within `@fulala/domain`) shared by every order source, so that legal transitions are identical everywhere.

#### Scenario: Canonical states and transitions
- **WHEN** an order progresses
- **THEN** it moves through `draft → submitted → confirmed → preparing → ready → served → completed`, with `cancelled` reachable from any pre-completion state
- **AND** `served` MAY be auto-satisfied for `takeout` fulfillment (no table delivery step)
- **AND** any transition not defined by the machine is rejected

#### Scenario: Illegal transition rejected
- **WHEN** a caller attempts to move an order from `completed` back to `preparing`
- **THEN** the transition is refused by the state machine
- **AND** the order state is unchanged

#### Scenario: Completion requires settlement
- **WHEN** a caller attempts to transition an order to `completed`
- **THEN** the transition is allowed only if the order is settled (payment captured OR explicitly marked pay-at-counter)
- **AND** an unsettled order cannot reach `completed`

### Requirement: Concurrency-safe transitions
The system SHALL prevent lost updates when multiple staff act on the same order, using both transition-legality checks and an optimistic-concurrency token.

#### Scenario: Two staff advance the same order
- **WHEN** two clients submit a transition for the same order with the same expected version
- **THEN** the first write succeeds and increments the order's `stateVersion`
- **AND** the second write is rejected as stale and its client reconciles to the authoritative state

### Requirement: Three ordering modes over one spine
The system SHALL support dine-in QR, order-ahead, and staff-entry ordering as distinct entry points onto the same order model and lifecycle.

#### Scenario: Mode recorded on order
- **WHEN** an order is created
- **THEN** it records its `source` (`qr` | `online` | `staff`) and `fulfillment` (`dine-in` | `takeout`)
- **AND** all three sources produce orders that flow through the identical lifecycle and appear on the same board

#### Scenario: Dine-in order bound to table
- **WHEN** an order originates from a table QR scan
- **THEN** it is associated with that table's active session
- **AND** the table reflects an active order in the dashboard

### Requirement: Option and pricing validation at submission
The system SHALL re-validate option selections and recompute totals authoritatively at submission time, rejecting orders with invalid selections.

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
