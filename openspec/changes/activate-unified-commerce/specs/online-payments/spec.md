## ADDED Requirements

### Requirement: Working stub-provider payment flow on localhost
The system SHALL implement a provider-agnostic payment interface with a deterministic localhost stub provider (authorize → capture → refund), backed by real `payments` records, so the full pay-via-QR loop is demonstrable end-to-end on localhost without real gateway credentials.

#### Scenario: Stub capture succeeds and is recorded
- **WHEN** a guest pays via QR for a dine-in order in local development
- **THEN** the stub provider authorizes and captures deterministically
- **AND** a `payments` row is written in `captured` state linked to the order with the captured amount in haléř

#### Scenario: Provider seam is the only thing that changes
- **WHEN** the configured payment provider is swapped
- **THEN** order creation, the pay flow, and the dashboard are unaffected
- **AND** only the provider adapter implementation differs

#### Scenario: Gateway failure surfaces as a typed result
- **WHEN** the stub provider is exercised with a failing intent
- **THEN** the failure is returned as a typed payment error, not an opaque thrown exception
- **AND** the order remains unpaid and re-payable

### Requirement: Idempotent capture
The system SHALL ensure a given order is captured at most once, keyed on an idempotency token, even under retries or duplicate callbacks.

#### Scenario: Duplicate capture is a no-op
- **WHEN** a capture is received again for an order that already has a captured payment
- **THEN** no second payment record or charge is created
- **AND** the existing captured payment is returned unchanged

### Requirement: Capture drives order settlement and reconciliation
The system SHALL make a successful capture the path that settles the order, so order completion remains gated on real settlement and the staff board reflects an accurate paid/unpaid state in real time.

#### Scenario: Captured payment settles the order
- **WHEN** a payment reaches `captured`
- **THEN** its order is marked settled with settlement path `pay-via-QR`
- **AND** the order becomes eligible to complete through the order lifecycle

#### Scenario: Pay-at-counter records a deferred choice
- **WHEN** a guest chooses to pay at the counter
- **THEN** the order records the `pay-at-counter` settlement path without a capture
- **AND** the staff board shows the order as unpaid until settled

#### Scenario: Completion stays gated on settlement
- **WHEN** completion is attempted for an order with no captured payment and no recorded counter settlement
- **THEN** the transition is refused
- **AND** the order remains in its pre-completion state

#### Scenario: Contract check exercises a real capture
- **WHEN** the headless contract check runs
- **THEN** it drives create → submit → choose pay-via-QR → stub capture → reconcile → complete
- **AND** it does not bypass payment by calling the internal settle step directly
