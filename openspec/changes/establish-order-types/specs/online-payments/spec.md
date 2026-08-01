## ADDED Requirements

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
- **WHEN** a waiter marks an order paid in cash
- **THEN** a payment record is appended with `tender: "cash"` and the waiter as the actor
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

An engaged-but-unconfirmed rail is NOT a payment status — no money has moved, so there is
no record to fold. That fact is carried by the order's `paymentIntentId`, which the Stripe
action stamps when it creates the intent.

#### Scenario: Client cannot declare itself paid
- **WHEN** a client calls a mutation supplying `paymentStatus: "paid"`
- **THEN** the argument is rejected as unknown
- **AND** the order's payment status is unchanged

#### Scenario: Partial settlement is not paid
- **WHEN** payment records settle less than the order total
- **THEN** `paymentStatus` reads `partial`
- **AND** the shortfall is visible on the command center

### Requirement: The lifecycle does not branch on tender
The system SHALL NOT make any kitchen, board, or ledger behaviour conditional on which
tender settled an order. Tender appears in reporting and reconciliation only.

#### Scenario: Same board treatment regardless of rail
- **WHEN** two identical orders are paid, one by card and one by cash
- **THEN** both occupy the same lane, in the same state, sorted only by `dueAt`

## MODIFIED Requirements

### Requirement: Payment precedes preparation for prepaid order types
The system SHALL refuse to advance a `preorder`, `delivery`, or `retail` order out of the
submitted state until its `paymentStatus` is `paid`. `dine_in` is exempt — it may be
prepared before it is settled.

#### Scenario: Unpaid preorder does not reach the kitchen
- **WHEN** a preorder is submitted but its payment has not settled
- **THEN** it is held in the submitted state
- **AND** it does not appear in the KDS queue at any lead time

#### Scenario: Dine-in prepares before paying
- **WHEN** a `dine_in` order is submitted with no payment
- **THEN** it enters the KDS queue immediately
- **AND** payment may settle at any later point before the order is completed
