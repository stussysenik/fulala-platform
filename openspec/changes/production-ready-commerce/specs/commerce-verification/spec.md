## ADDED Requirements

### Requirement: Property-based domain invariants
The system SHALL verify the money and pricing domain with property-based tests over generated inputs, asserting the invariants that must hold for all values, not just chosen examples.

#### Scenario: Money is conserved and never floats
- **WHEN** totals, VAT extraction, and bill-split run over generated carts
- **THEN** all amounts are integer haléř and never negative
- **AND** the sum of split shares equals the original total exactly (no rounding leak)

#### Scenario: VAT is internally consistent
- **WHEN** VAT 12% inclusive is computed over generated subtotals
- **THEN** net + tax equals gross for every case
- **AND** recomputing from the stored rate reproduces the same tax to the haléř

### Requirement: Exhaustive state-machine legality
The system SHALL prove the order and table-session machines reject every illegal transition and accept every legal one, so no code path can move an order into an impossible state.

#### Scenario: Every illegal order transition is rejected
- **WHEN** each (from-state, to-state) pair not permitted by the order machine is attempted via `transitionOrder`
- **THEN** the transition is rejected for every illegal pair
- **AND** every legal pair is accepted from the correct precondition

#### Scenario: Completion stays gated on settlement
- **WHEN** completion is attempted for an order with no captured payment and no recorded counter settlement
- **THEN** the transition is refused for every such case

### Requirement: Concurrency stress harness against the live backend
The system SHALL provide a harness that drives the live local backend with parallel actors and asserts the financial and state invariants hold under contention, so concurrency safety is proven, not assumed.

#### Scenario: Concurrent double-submit yields one order
- **WHEN** the same checkout is submitted concurrently N times
- **THEN** at most one order is created (or all but one are rejected) per the idempotency/version contract
- **AND** no duplicate order sequence number is issued

#### Scenario: Concurrent double-capture charges once
- **WHEN** `capturePayment` is invoked concurrently with the same idempotency key
- **THEN** exactly one capture and one `payments` row result
- **AND** the order is settled exactly once

#### Scenario: Racing transitions respect versioning
- **WHEN** multiple actors race to transition the same order with the same `stateVersion`
- **THEN** exactly one succeeds and the rest are rejected as stale
- **AND** the order's final state is reachable by one legal path

#### Scenario: Parallel QR scans open one session
- **WHEN** the same table code is scanned concurrently
- **THEN** exactly one active session exists for that table afterward
- **AND** no order is attributable to a non-existent or duplicate session

#### Scenario: Duplicate webhook delivery settles once
- **WHEN** the same provider event is delivered concurrently multiple times
- **THEN** the order is settled exactly once and one audit event is recorded for the capture

### Requirement: Fault injection on the payment path
The system SHALL verify the payment path under injected provider faults (decline, unavailable/timeout, invalid amount), asserting the order is left in a correct, re-payable state with no orphaned charge.

#### Scenario: Provider timeout leaves no phantom capture
- **WHEN** the provider times out mid-authorize during the harness run
- **THEN** no `payments` row is left in `captured` without a corresponding provider capture
- **AND** the order remains unpaid and re-payable, and reconciliation can converge it

#### Scenario: Decline does not settle
- **WHEN** the provider declines
- **THEN** the order is not settled and no completion is possible
- **AND** a typed failure is surfaced, not an opaque throw

### Requirement: Verification is the merge gate
The system SHALL package the domain, exhaustiveness, concurrency, and fault-injection checks into a single runnable suite with deterministic seed/teardown, intended to gate merge of commerce changes.

#### Scenario: Suite runs deterministically and reports pass/fail
- **WHEN** the verification suite is run against a freshly seeded local deployment
- **THEN** it sets up and tears down deterministic state
- **AND** it exits non-zero if any invariant is violated, naming the violated invariant
