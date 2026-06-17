## ADDED Requirements

### Requirement: Public self-order surface on the canonical backend
The system SHALL provide a public, table-agnostic order page at `/order` on `web-site`, served entirely by the canonical backend (`packages/backend`), reachable from the primary navigation between Menu and Reservations.

#### Scenario: Guest browses the live menu
- **WHEN** a guest opens `/order`
- **THEN** the page renders active categories and available items from `menu.getFullMenu` with on-read image URLs and prices shown in Kč (from haléř)
- **AND** the data is a live Convex subscription that re-renders if the menu changes, with no reload

#### Scenario: Ordering ships dark
- **WHEN** the `ordering-enabled` flag is absent or not exactly `true`
- **THEN** the page still shows the menu but disables add-to-cart and checkout
- **AND** a notice explains ordering is paused

### Requirement: Server-authoritative cart and option validation
The system SHALL treat the client cart as a display mirror only; price and option validity are decided by the server at order time.

#### Scenario: Required option must be chosen
- **WHEN** a guest adds an item whose option group is required (e.g. tea `temperature`)
- **THEN** the UI defaults the group to a valid value so a selection always exists
- **AND** `orders.placeOrder` re-validates the selection server-side and rejects an invalid or missing required option

#### Scenario: Price cannot be set by the client
- **WHEN** an order is placed
- **THEN** `placeOrder` re-reads each menu item's price (haléř) from the DB and recomputes totals with VAT 12% inclusive from the single settings source
- **AND** any client-supplied price is ignored

#### Scenario: Empty order is refused
- **WHEN** checkout is attempted with no cart lines
- **THEN** `placeOrder` throws and no order row is created

### Requirement: Pre-order with a minimum lead time
The system SHALL allow a guest to schedule an order for later via an optional `scheduledFor` timestamp, constrained to at least 15 minutes ahead and within opening hours.

#### Scenario: ASAP order
- **WHEN** a guest places an order without choosing a time
- **THEN** the order has no `scheduledFor` and is treated as immediate

#### Scenario: Valid pre-order
- **WHEN** a guest selects a pickup time at least 15 minutes ahead and within opening hours
- **THEN** the order is accepted with `scheduledFor` set
- **AND** the staff board shows and sorts the order by its scheduled time

#### Scenario: Too-soon pre-order is refused
- **WHEN** a guest selects a time less than 15 minutes ahead, or outside opening hours
- **THEN** `placeOrder` rejects the order with a lead-time / hours error
- **AND** the UI surfaces the reason without losing the cart

### Requirement: Consumer payment step driving the existing provider seam
The system SHALL present a payment step that offers pay-online and pay-at-counter, carries an optional tip, and drives the `online-payments` provider seam without the frontend knowing the provider.

#### Scenario: Pay online via the stub
- **WHEN** a guest chooses pay-online and confirms
- **THEN** the UI calls `payments.capturePayment` with an idempotency key equal to the order id and the tip-inclusive amount in haléř
- **AND** on a captured result the order is settled `pay-via-QR` and shown paid on the staff board

#### Scenario: Pay at counter
- **WHEN** a guest chooses pay-at-counter
- **THEN** the order records the `pay-at-counter` settlement path with no capture
- **AND** the confirmation tells the guest to pay on arrival

#### Scenario: Payment failure is recoverable
- **WHEN** the provider returns a typed failure
- **THEN** the UI shows a non-blocking error and the order remains unpaid and re-payable
- **AND** no second payment record is created on retry of an already-captured order

### Requirement: Confirmation with a server-authoritative order number
The system SHALL confirm a placed order with the order number assigned by the server, never one generated on the client.

#### Scenario: Confirmation reflects the server
- **WHEN** an order is placed
- **THEN** the confirmation shows the `orderNumber` and total returned by `placeOrder`
- **AND** the same order number identifies the order on the staff board

### Requirement: Motion respects reduced-motion preferences
The system SHALL animate the order flow tastefully and SHALL collapse all non-essential motion to instant when the user prefers reduced motion.

#### Scenario: Reduced motion disables transforms
- **WHEN** the user's environment sets `prefers-reduced-motion: reduce`
- **THEN** hero, add-to-cart, drawer, and success animations render without transform/opacity transitions
- **AND** all functionality remains available
