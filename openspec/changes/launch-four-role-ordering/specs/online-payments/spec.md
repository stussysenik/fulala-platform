## ADDED Requirements

### Requirement: Payment method and context recorded
The system SHALL record how and where each order is paid — `paymentMethod`
(`card | cash | pending`) and `payContext` (`qr | counter`) — so cash and counter sales
are first-class alongside card pay-via-QR.

#### Scenario: Cash at counter without a card flow
- **WHEN** a `manager`/`owner` marks an order paid in cash at the counter
- **THEN** `paymentStatus` becomes `paid`, `paymentMethod` is `cash`, `payContext` is `counter`
- **AND** no Stripe PaymentIntent is created

#### Scenario: Card via QR remains webhook-authoritative
- **WHEN** a guest pays by card via QR
- **THEN** the paid state is set only by the verified Stripe webhook
- **AND** `paymentMethod` is `card` and `payContext` is `qr`

### Requirement: Idempotent refunds
The system SHALL let an authorized role refund a paid order via Stripe, applied exactly
once, with the refunded state derived from the provider, not the client.

#### Scenario: Refund a paid order
- **WHEN** a `manager`/`owner` refunds a `paid` order
- **THEN** a Stripe refund is issued and `paymentStatus` becomes `refunded` with a ledger event

#### Scenario: Refund applied once
- **WHEN** the refund path runs more than once for the same order
- **THEN** the order is refunded a single time
- **AND** duplicate calls are no-ops
