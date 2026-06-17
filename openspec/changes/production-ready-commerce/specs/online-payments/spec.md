## MODIFIED Requirements

### Requirement: Capture drives order settlement and reconciliation
The system SHALL make a successful capture the path that settles the order, whether the capture is confirmed synchronously on the client round-trip or asynchronously via a signature-verified provider webhook, so order completion remains gated on real settlement and the staff board reflects an accurate paid/unpaid state in real time across all providers.

#### Scenario: Captured payment settles the order
- **WHEN** a payment reaches `captured` (by client confirmation or webhook)
- **THEN** its order is marked settled with settlement path `pay-via-QR`
- **AND** the order becomes eligible to complete through the order lifecycle

#### Scenario: Settlement arrives via webhook when the client drops
- **WHEN** the guest closes the hosted payment page but the provider later confirms capture by webhook
- **THEN** the order is still settled from the webhook event
- **AND** the staff board shows it paid without any client action

#### Scenario: Pay-at-counter records a deferred choice
- **WHEN** a guest chooses to pay at the counter
- **THEN** the order records the `pay-at-counter` settlement path without a capture
- **AND** the staff board shows the order as unpaid until settled

#### Scenario: Completion stays gated on settlement
- **WHEN** completion is attempted for an order with no captured payment and no recorded counter settlement
- **THEN** the transition is refused
- **AND** the order remains in its pre-completion state

#### Scenario: Contract check exercises a real provider capture
- **WHEN** the headless contract check runs
- **THEN** it drives create → submit → choose pay-via-QR → provider capture (stub or sandbox) → webhook/reconcile → complete
- **AND** it does not bypass payment by calling the internal settle step directly

## ADDED Requirements

### Requirement: capturePayment is provider-routed
The system SHALL route `capturePayment` through the provider router rather than a hard-coded stub, so the same mutation drives the stub, Comgate, or Stripe depending on configuration while preserving its idempotency contract on `idempotencyKey`.

#### Scenario: Routing does not change the caller contract
- **WHEN** the configured provider changes between stub, Comgate, and Stripe
- **THEN** the `capturePayment` signature, idempotency behavior, and settlement outcome are unchanged for the caller
- **AND** only the resolved provider and stored `provider` field differ
