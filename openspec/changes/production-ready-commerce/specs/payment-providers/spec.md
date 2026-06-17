## ADDED Requirements

### Requirement: Real Comgate adapter behind the provider seam
The system SHALL provide a Comgate adapter implementing the `PaymentProvider` seam (`authorize`/`capture`/`refund`/`void`) over Comgate's REST API, returning the typed `Result` contract (never an opaque thrown exception), so the existing pay flow, order lifecycle, and dashboards are unchanged when Comgate is the configured provider.

#### Scenario: Comgate authorize returns a typed reference
- **WHEN** a payment intent is authorized through the Comgate adapter in sandbox mode
- **THEN** the adapter returns `{ ok: true, value }` carrying the Comgate transaction reference and a hosted-payment redirect/URL
- **AND** the amount sent to Comgate equals the order total in haléř with currency CZK

#### Scenario: Comgate decline is a typed failure
- **WHEN** Comgate reports a declined or cancelled transaction
- **THEN** the adapter returns `{ ok: false, error }` with a `declined` error kind and no charge is captured
- **AND** the order remains unpaid and re-payable

#### Scenario: Comgate unavailability does not throw
- **WHEN** the Comgate API is unreachable or times out
- **THEN** the adapter returns `{ ok: false, error }` with a `provider_unavailable` kind
- **AND** no `payments` row is left in an indeterminate `captured` state

### Requirement: Real Stripe adapter behind the provider seam
The system SHALL provide a Stripe adapter implementing the same `PaymentProvider` seam using Stripe PaymentIntents, returning the typed `Result` contract, so online pre-orders can be paid through Stripe without any change to order or dashboard code.

#### Scenario: Stripe PaymentIntent authorize/capture
- **WHEN** a payment is processed through the Stripe adapter in test mode
- **THEN** a PaymentIntent is created for the order total in haléř with the correct currency
- **AND** a successful confirmation yields `{ ok: true, value }` carrying the PaymentIntent id as the external reference

#### Scenario: Stripe card decline is typed
- **WHEN** Stripe returns a card decline (e.g. test decline card)
- **THEN** the adapter returns `{ ok: false, error }` with a `declined` kind
- **AND** the order remains unpaid and re-payable

### Requirement: No card data touches our servers
The system SHALL keep the merchant in PCI SAQ-A scope: raw card data (PAN, CVV, expiry) SHALL never be received, logged, or stored by our backend; payment entry happens only via the provider's hosted fields, hosted page, or redirect.

#### Scenario: Server never receives a PAN
- **WHEN** a guest pays online via any provider
- **THEN** the card details are entered into provider-hosted UI, not our forms
- **AND** no request to our backend or Convex function carries card numbers, CVV, or expiry
- **AND** no log line or `payments`/`paymentEvents` row contains card data

### Requirement: Per-order provider routing
The system SHALL select the payment provider per order via an explicit routing policy (channel, currency, and provider availability), defaulting deterministically, so the choice is auditable and a provider outage degrades gracefully.

#### Scenario: Routing is recorded on the payment
- **WHEN** a payment is initiated for an order
- **THEN** the chosen provider is resolved by the routing policy and stored on the `payments` row (`provider`)
- **AND** the same order paid twice (after a failed first attempt) records which provider handled each attempt in the audit trail

#### Scenario: Stub remains selectable for local verification
- **WHEN** the environment is configured for local verification with no real keys
- **THEN** the router selects the deterministic stub provider
- **AND** the full pay loop runs without contacting any external gateway

### Requirement: Webhook reconciliation is the settlement source of truth
The system SHALL expose a signature-verified webhook endpoint (Convex HTTP action) that records provider events and settles orders idempotently, treating the provider's asynchronous callback — not the client round-trip — as the authoritative settlement signal.

#### Scenario: Webhook signature is verified
- **WHEN** a webhook request arrives with a missing or invalid provider signature
- **THEN** the request is rejected without mutating any payment or order
- **AND** the rejection is recorded in the payment audit trail

#### Scenario: Valid capture webhook settles the order
- **WHEN** a signature-valid webhook reports a successful capture for an order
- **THEN** the matching `payments` row reaches `captured` and the order is settled `pay-via-QR`
- **AND** the settlement occurs even if the client never returned from the hosted page

#### Scenario: Duplicate webhook is a no-op
- **WHEN** the same provider event id is delivered more than once
- **THEN** the event is recognized via a webhook idempotency key and ignored after the first
- **AND** no second capture, settlement, or audit duplicate is created

### Requirement: Idempotent capture, refund, and void with a typed result
The system SHALL ensure capture, refund, and void are each at-most-once per idempotency key and always return a typed `Result`, so retries, duplicate callbacks, and partial failures cannot double-charge, double-refund, or throw opaquely.

#### Scenario: Duplicate capture is a no-op
- **WHEN** a capture is requested again for an order that already has a captured payment
- **THEN** no second charge or `payments` row is created
- **AND** the existing captured payment is returned unchanged

#### Scenario: Refund is idempotent and audited
- **WHEN** a refund is issued for a captured payment and the request is retried with the same idempotency key
- **THEN** at most one refund is performed at the provider
- **AND** the payment reaches `refunded` and the action is recorded in the audit trail

#### Scenario: Void before capture
- **WHEN** an authorized-but-not-captured intent is voided
- **THEN** the authorization is released with no funds captured
- **AND** the payment reaches `voided`

### Requirement: Append-only payment audit trail
The system SHALL record every payment-relevant event (authorize, capture, refund, void, webhook received, webhook rejected, reconciliation repair) in an append-only `paymentEvents` table keyed to the payment and order, so every state change is explainable after the fact.

#### Scenario: Every transition leaves an event
- **WHEN** a payment moves between any two states
- **THEN** an immutable `paymentEvents` row records the from/to state, provider, external reference, and timestamp
- **AND** no event row is ever updated or deleted

### Requirement: Reconciliation repair path
The system SHALL provide a reconciliation operation that, given an order or payment whose local state disagrees with the provider, queries the provider and converges the local state, so a dropped webhook or crashed client cannot leave an order permanently wrong.

#### Scenario: Dropped webhook is repaired
- **WHEN** a payment is `processing` locally but the provider reports it captured, and reconciliation runs
- **THEN** the local payment is advanced to `captured` and the order settled
- **AND** the repair is recorded in the audit trail with its trigger

### Requirement: Sandbox by default; production gated
The system SHALL default to provider sandbox/test mode and SHALL require explicit configuration to use production credentials; provider keys and webhook secrets SHALL be read from environment only and never committed.

#### Scenario: Missing production authorization stays in sandbox
- **WHEN** no explicit production flag and live keys are present
- **THEN** the system operates against sandbox/test endpoints with test keys
- **AND** real money is never moved
