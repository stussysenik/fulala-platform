## MODIFIED Requirements

### Requirement: Order backing gates kitchen-fire

An order SHALL NOT transition to a kitchen-visible state (`confirmed`/fired) unless it holds a successful payment authorization (a card pre-auth hold) or an explicit, audited owner override. The kitchen board SHALL show only backed tickets.

#### Scenario: Authorized hold fires the kitchen
- **WHEN** a guest confirms an order and Stripe returns a successful authorization (`payment_intent` in `requires_capture`)
- **THEN** the order becomes `confirmed`, the kitchen ticket fires, and the card is NOT yet charged

#### Scenario: Unbacked order never fires
- **WHEN** authorization fails, is abandoned, or never completes
- **THEN** the order stays pre-kitchen (`pending`), no ticket fires, and nothing is cooked

#### Scenario: Cash is backed, never an IOU
- **WHEN** a guest chooses to pay cash at pickup
- **THEN** the kitchen fires only while a card authorization still backs the meal; on no-show the hold is captured, and on collection (cash paid) the hold is released

### Requirement: Manual-capture payment lifecycle

The payment seam SHALL support authorize → capture/release. Confirmation authorizes (manual capture); capture and release are idempotent and reconciled by webhook (the webhook remains the source of truth).

#### Scenario: Capture at pickup
- **WHEN** staff marks an order collected and calls `capturePayment(orderId)`
- **THEN** the held authorization is captured in full and the order settles `paid`; a duplicate capture call is a no-op (idempotent)

#### Scenario: Release a hold
- **WHEN** an order is cancelled by the shop, or cash is paid on collection, and `releaseAuthorization(orderId)` is called
- **THEN** the authorization is cancelled, the guest is never charged, and the order closes without settlement

### Requirement: No-show fee

A `no_show` transition SHALL capture the configured no-show fee from the held authorization (a settings-driven flat amount in haléř or percent), then close the order. Holds approaching the card-auth expiry SHALL be released or captured by a scheduled job before they lapse.

#### Scenario: Guest never collects
- **WHEN** an order is marked `no_show`
- **THEN** the no-show fee (per `no-show-fee` settings) is captured from the hold and the order closes; the remaining authorized amount is released

#### Scenario: Hold nears expiry
- **WHEN** a held authorization approaches its ~7-day expiry without capture
- **THEN** the scheduled job applies the configured expiry policy (release, or capture as no-show) before the auth lapses, so no backing is silently lost
