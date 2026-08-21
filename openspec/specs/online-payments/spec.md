# Online Payments

Money is recorded as a list of payment records against an order, each carrying a
`tender: stripe | qerko | cash`. Payment status is derived from the sum of records, never
authored. The lifecycle never branches on tender. The payment seam is provider-agnostic so a
gateway can be swapped without touching order or UI code.

This spec merges the payment requirements of `establish-order-types`, `add-qerko-tender`,
`establish-unified-platform`, and `launch-four-role-ordering`. Where those changes modeled
payments with `paymentMethod`/`payContext`/Effect.ts state machines, this living spec adopts
the authoritative model from `CANON.md` and `DECISIONS.md` D10–D15: a `tender` axis
independent of `orderType`, a derived `paymentStatus`, and a single ledger the lifecycle does
not branch on.

## Requirements

### Requirement: Payments are settled tenders against an order
The system SHALL record money as a list of payment records against an order, each carrying
`tender: stripe | qerko | cash`, an amount in minor units, an external reference, the actor
who recorded it, and a timestamp. An order MAY carry more than one payment record.

#### Scenario: Card payment recorded
- **WHEN** a Stripe PaymentIntent for an order succeeds and the webhook fires
- **THEN** a payment record is appended with `tender: "stripe"`, the amount Stripe reports,
  and the PaymentIntent id as the reference
- **AND** a `paid` ledger event is appended

#### Scenario: Cash payment recorded by staff
- **WHEN** a manager marks an order paid in cash at the counter
- **THEN** a payment record is appended with `tender: "cash"` and the manager as the actor
- **AND** no payment rail is contacted

#### Scenario: Duplicate webhook is idempotent
- **WHEN** the same Stripe webhook event is delivered twice
- **THEN** exactly one payment record exists for that reference
- **AND** exactly one `paid` ledger event exists

### Requirement: Payment status is derived, never authored
The system SHALL derive `paymentStatus` from the sum of payment records against the order
total: `unpaid` when nothing has settled, `partial` when settled amounts fall short of the
total, `paid` when they meet it, `refunded` when a refund reverses it. No mutation SHALL
accept `paymentStatus` as an input, and no mutation SHALL write it.

An engaged-but-unconfirmed rail is NOT a payment status — no money has moved, so there is no
record to fold. That fact is carried by the order's `paymentIntentId`, which the Stripe action
stamps when it creates the intent.

#### Scenario: Client cannot declare itself paid
- **WHEN** a client calls a mutation supplying `paymentStatus: "paid"`
- **THEN** the argument is rejected as unknown
- **AND** the order's payment status is unchanged

#### Scenario: Partial settlement is not paid
- **WHEN** payment records settle less than the order total
- **THEN** `paymentStatus` reads `partial`
- **AND** the shortfall is visible on the command center

### Requirement: The lifecycle does not branch on tender
The system SHALL NOT make any kitchen, board, or ledger behaviour conditional on which tender
settled an order. Tender appears in reporting and reconciliation only. This holds for Qerko
exactly as it holds for Stripe and cash.

#### Scenario: Same board treatment regardless of rail
- **WHEN** two identical orders are paid, one by card and one by cash
- **THEN** both occupy the same lane, in the same state, sorted only by `dueAt`

#### Scenario: Qerko order is an ordinary order
- **WHEN** an order settles through Qerko
- **THEN** its lane, state, sort position, and ledger events are identical to the same order
  settled by card

#### Scenario: Rail outage does not block service
- **WHEN** the Qerko rail is unreachable
- **THEN** the order can still be settled by card or cash
- **AND** the guest is told which options remain, in their language

### Requirement: Payment precedes preparation for prepaid order types
The system SHALL refuse to advance a `preorder`, `delivery`, or `retail` order out of the
submitted state until its `paymentStatus` is `paid`. `dine_in` is exempt — it may be prepared
before it is settled.

#### Scenario: Unpaid preorder does not reach the kitchen
- **WHEN** a preorder is submitted but its payment has not settled
- **THEN** it is held in the submitted state
- **AND** it does not appear in the KDS queue at any lead time

#### Scenario: Dine-in prepares before paying
- **WHEN** a `dine_in` order is submitted with no payment
- **THEN** it enters the KDS queue immediately
- **AND** payment may settle at any later point before the order is completed

### Requirement: Qerko is a tender with a published bill
The system SHALL allow a `dine_in` order to be settled through Qerko by publishing the order's
bill to the rail, presenting the guest a code or link, and settling the order only on a
verified callback from the rail.

#### Scenario: Guest pays in the Qerko app
- **WHEN** a guest chooses Qerko on the tracker for their open dine-in order
- **THEN** the bill is published with the server-computed total
- **AND** the guest is shown the code or link to open the app

#### Scenario: Settlement comes from the rail, never the guest
- **WHEN** the guest reports having paid but no callback has arrived
- **THEN** the order remains unsettled
- **AND** no payment record is written

#### Scenario: Callback settles the order
- **WHEN** a verified Qerko callback reports payment for a published bill
- **THEN** a payment record is appended with `tender: "qerko"`, the settled amount, and the
  rail's reference
- **AND** a `paid` ledger event is appended
- **AND** the guest tracker reflects settlement without the guest acting

### Requirement: Qerko callbacks are authenticated and idempotent
The system SHALL verify the authenticity of every Qerko callback before acting on it, and
SHALL produce exactly one payment record per rail reference regardless of redelivery.

#### Scenario: Unverified callback refused
- **WHEN** a callback arrives whose signature or shared secret does not verify
- **THEN** the endpoint responds with an error
- **AND** no payment record and no ledger event are written

#### Scenario: Redelivered callback is a no-op
- **WHEN** the same callback reference is delivered twice
- **THEN** exactly one payment record exists
- **AND** exactly one `paid` ledger event exists

#### Scenario: Callback for an unknown bill
- **WHEN** a callback references a bill this deployment did not publish
- **THEN** the endpoint responds with an error naming the condition
- **AND** no order is modified

### Requirement: Tips are recorded beside the bill, never inside it
The system SHALL record a tip settled through a tender on the payment record as its own
amount, and SHALL NOT add it to the order total. The order total SHALL continue to equal the
server-computed price of what was ordered.

#### Scenario: Tip does not change the bill
- **WHEN** a guest pays a 500 CZK bill with a 50 CZK tip
- **THEN** the order total remains 500
- **AND** the payment record carries 500 settled and 50 tip

#### Scenario: Close-of-day separates tip from revenue
- **WHEN** a manager reads the day's figures
- **THEN** settled revenue and tips are stated separately, per tender

### Requirement: An unconfigured rail is absent, not broken
The system SHALL hide the Qerko option from the guest surface when no credentials are
configured, and its callback endpoint SHALL refuse with a clear "not configured" response.

#### Scenario: No credentials, no option
- **WHEN** the deployment has no Qerko credentials
- **THEN** the guest tracker shows only the configured tenders
- **AND** nothing on the surface refers to Qerko

#### Scenario: Endpoint refuses cleanly
- **WHEN** the callback endpoint is called on an unconfigured deployment
- **THEN** it responds with an error stating it is not configured
- **AND** logs nothing sensitive

### Requirement: Idempotent capture and refunds
The system SHALL ensure a given order is captured at most once even under retries or duplicate
callbacks, and SHALL apply a refund exactly once.

#### Scenario: Duplicate capture is a no-op
- **WHEN** a capture for an already-captured order is received again
- **THEN** no second charge occurs
- **AND** the payment remains in its existing state

#### Scenario: Refund a paid order
- **WHEN** a manager refunds a `paid` order
- **THEN** a refund is issued and `paymentStatus` becomes `refunded` with a ledger event

#### Scenario: Refund applied once
- **WHEN** the refund path runs more than once for the same order
- **THEN** the order is refunded a single time
- **AND** duplicate calls are no-ops

### Requirement: Provider-agnostic payment seam
The system SHALL define a payment-provider interface so that the concrete gateway can be
swapped without changing order or UI code, and SHALL provide a stubbed provider for localhost
so the full pay flow is demonstrable end-to-end without real credentials.

#### Scenario: Single seam for providers
- **WHEN** the payment provider is changed in configuration
- **THEN** order creation, the pay flow, and the dashboard are unaffected
- **AND** only the provider adapter implementation differs

#### Scenario: Stubbed provider for localhost
- **WHEN** running in local development without real gateway credentials
- **THEN** a stub provider simulates authorize/capture/refund deterministically
- **AND** the full pay-via-QR flow is demonstrable end-to-end on localhost

### Requirement: Payment reconciled with order lifecycle
The system SHALL keep payment status consistent with order status so the dashboard shows an
accurate paid/unpaid state.

#### Scenario: Paid order reflected live
- **WHEN** a payment reaches `captured`
- **THEN** the associated order is marked paid in real time on the staff dashboard
- **AND** a failed payment leaves the order unpaid and re-payable
