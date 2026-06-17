## MODIFIED Requirements

### Requirement: Consumer payment step driving the existing provider seam
The system SHALL present a payment step that offers pay-online and pay-at-counter, carries an optional tip, and drives the `online-payments` provider seam through a **real provider** (Comgate or Stripe, sandbox/test by default) without the frontend knowing which provider is used, so the pay-via-QR flow completes end-to-end against a real gateway in test mode.

#### Scenario: Pay online via a real provider in sandbox
- **WHEN** a guest chooses pay-online and confirms
- **THEN** the UI calls `payments.capturePayment` with an idempotency key equal to the order id and the tip-inclusive amount in haléř
- **AND** the configured real provider (sandbox/test) processes the payment via its hosted UI/redirect
- **AND** on a captured result (synchronously or by webhook) the order is settled `pay-via-QR` and shown paid on the staff board

#### Scenario: Pay at counter
- **WHEN** a guest chooses pay-at-counter
- **THEN** the order records the `pay-at-counter` settlement path with no capture
- **AND** the confirmation tells the guest to pay on arrival

#### Scenario: Payment failure is recoverable without double-charge
- **WHEN** the provider returns a typed failure (declined, unavailable, invalid amount)
- **THEN** the UI shows a non-blocking error and the order remains unpaid and re-payable
- **AND** no second capture or `payments` row is created on retry of an already-captured order
- **AND** the cart and entered details are not lost
