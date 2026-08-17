## ADDED Requirements

### Requirement: Pure logic is covered by fast, deterministic unit tests
Every pure module introduced by this batch SHALL have a unit test that runs in milliseconds
and is deterministic (no clock, no network — time and IO are injected). The suite SHALL fail
a change that adds pure logic without a covering test.

#### Scenario: Slot math is tested
- **WHEN** `src/lib/domain/slots.ts` changes
- **THEN** `tests/unit/slots.test` runs closed deterministic cases including DST, cutoff
      boundary, and closed day
- **AND** it completes in under 100ms

#### Scenario: Every pure module has a test
- **WHEN** the unit suite runs
- **THEN** there is a test file for every module under `src/lib/{slots,delivery,retail,qr,
      menu,floor-plan}/`
- **AND** a missing test fails the gate (coverage bar or explicit inventory)

### Requirement: Concurrency races the specs name are tested
The races the specs explicitly call out SHALL have a passing scenario test. These are the
highest-signal tests in the suite and SHALL be green before any deploy touches an ordering
path.

#### Scenario: Last-slot race
- **WHEN** two submits hit the final place in a slot concurrently
- **THEN** exactly one succeeds and capacity is exactly one higher
- **AND** the test fails if either two succeed or neither does

#### Scenario: Last-pack race
- **WHEN** two submits hit the final retail pack concurrently
- **THEN** exactly one `sold` movement is recorded and on-hand never goes negative

#### Scenario: Concurrent QR rotation
- **WHEN** two rotations hit the same table in the same tick
- **THEN** exactly one new code is minted and the table has exactly one active code

#### Scenario: Stock decrement never double-sells
- **WHEN** N concurrent submits against stock of M < N
- **THEN** at most M succeed and on-hand ends at 0, never below

### Requirement: A load harness drives the target volume
The system SHALL have a load harness that drives the order pipeline at the equivalent of
1000 new guests/week, concentrated into peak hours as a real week is, and asserts: latency
under budget, error rate below a threshold, and zero oversell of capacity or stock.

#### Scenario: Peak-hour load
- **WHEN** the harness runs the peak-hour concentration of the 1000-guest/week model
- **THEN** the 95th-percentile order-submit latency is under the configured budget
- **AND** the error rate is below the configured threshold
- **AND** capacity and stock are reconciled — nothing oversold — at the end of the run

#### Scenario: No silent data corruption under load
- **WHEN** the harness finishes
- **THEN** the ledger hash chain verifies over the full sequence
- **AND** every order's price snapshot matches the menu price at its order time

#### Scenario: Load test fails the gate on regression
- **WHEN** a change raises the error rate or latency above budget
- **THEN** `pnpm test:stress` fails and the deploy is blocked

### Requirement: Post-deploy smoke hits the real surfaces
After a deploy, a smoke suite SHALL hit the served `/order` and `/t/[token]` surfaces with
a headless browser and assert each works end to end within a latency budget.

#### Scenario: Menu renders on the order surface
- **WHEN** the smoke hits `/order`
- **THEN** a real menu item (from the live menu) renders with a current price
- **AND** the cart accepts it and a tracker is returned

#### Scenario: QR surface orders for its table
- **WHEN** the smoke hits a `/t/[token]` for a real table
- **THEN** the session binds to that table and an order can be submitted
- **AND** it lands on the command center on the right table

#### Scenario: Smoke failure blocks promotion
- **WHEN** a smoke check fails or exceeds the latency budget
- **THEN** the deploy is not promoted to live
- **AND** the failure is observable (not silent)

### Requirement: Tests are unambiguous — one meaning, one outcome
Every test SHALL assert exactly one behavior with a name that states the expected outcome.
A test that can pass for two different reasons is rejected. The suite SHALL be legible to a
session that never saw the code written.

#### Scenario: Test names state the outcome
- **WHEN** a reviewer reads a test name
- **THEN** they know the exact behavior it proves without reading the body

#### Scenario: No test asserts more than one behavior
- **WHEN** a test file is reviewed
- **THEN** each test has exactly one primary assertion (setup may assert preconditions,
      but the test's name maps to one outcome)
