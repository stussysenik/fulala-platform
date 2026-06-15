## ADDED Requirements

### Requirement: Provider-agnostic payment interface
The system SHALL define a payment-provider interface so that the concrete gateway (e.g. Stripe, Comgate, GoPay) can be swapped without changing order or UI code.

#### Scenario: Single seam for providers
- **WHEN** the payment provider is changed in configuration
- **THEN** order creation, the pay flow, and the dashboard are unaffected
- **AND** only the provider adapter implementation differs

#### Scenario: Stubbed provider for localhost
- **WHEN** running in local development without real gateway credentials
- **THEN** a stub provider simulates authorize/capture/refund deterministically
- **AND** the full pay-via-QR flow is demonstrable end-to-end on localhost

### Requirement: Typed payment state machine
The system SHALL model payment as an explicit state machine with typed errors at the external IO edge (implemented with Effect.ts inside Convex actions).

#### Scenario: Payment states
- **WHEN** a payment is processed
- **THEN** it moves through `requires_payment → authorized → captured → completed`, with `failed` and `refunded` as terminal branches
- **AND** gateway failures surface as typed errors, not thrown opaque exceptions

#### Scenario: Guest chooses pay-via-QR or pay-at-counter
- **WHEN** a guest reaches checkout for a dine-in order
- **THEN** they may choose to pay online (pay-via-QR) or defer to pay-at-counter
- **AND** the order records the chosen settlement path

### Requirement: Idempotent capture
The system SHALL ensure a given order is captured at most once even under retries or duplicate callbacks.

#### Scenario: Duplicate capture is a no-op
- **WHEN** a capture for an already-captured order is received again
- **THEN** no second charge occurs
- **AND** the payment remains in its existing captured/completed state

### Requirement: Payment reconciled with order lifecycle
The system SHALL keep payment status consistent with order status so the dashboard shows an accurate paid/unpaid state.

#### Scenario: Paid order reflected live
- **WHEN** a payment reaches `captured`
- **THEN** the associated order is marked paid in real time on the staff dashboard
- **AND** a failed payment leaves the order unpaid and re-payable
