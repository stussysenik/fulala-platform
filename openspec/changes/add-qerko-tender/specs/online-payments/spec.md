## ADDED Requirements

### Requirement: Qerko is a tender with a published bill
The system SHALL allow a `dine_in` order to be settled through Qerko by publishing the
order's bill to the rail, presenting the guest a code or link, and settling the order only
on a verified callback from the rail.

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

## MODIFIED Requirements

### Requirement: The lifecycle does not branch on tender
The system SHALL NOT make any kitchen, board, or ledger behaviour conditional on which
tender settled an order, and this SHALL hold for Qerko exactly as it holds for Stripe and
cash. Tender appears in reporting and reconciliation only.

#### Scenario: Qerko order is an ordinary order
- **WHEN** an order settles through Qerko
- **THEN** its lane, state, sort position, and ledger events are identical to the same order
  settled by card

#### Scenario: Rail outage does not block service
- **WHEN** the Qerko rail is unreachable
- **THEN** the order can still be settled by card or cash
- **AND** the guest is told which options remain, in their language
