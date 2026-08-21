# QR Ordering Verification

The dine-in QR loop must be proven end-to-end — scan → payable, submittable order → settles
as paid without real money → appears as paid on the staff board — before any editor code is
written. No success claim without proof.

## Requirements

### Requirement: The dine-in QR loop is proven end-to-end before the floor-plan editor is built
The system SHALL allow the change to verify, by running it, that a scanned QR leads to a
payable, submittable order that settles as paid without real money and appears as paid on the
staff board. Verification MUST happen before any editor code is written.

#### Scenario: No success claim without proof
- **WHEN** the loop cannot be run in the current environment (no network, no dev deployment, or
  a live Stripe key blocks `testPay`)
- **THEN** the change MUST report that honestly and produce the exact handoff commands, and
  MUST NOT claim the loop passed

#### Scenario: Full loop runs green
- **WHEN** the dev deployment has no live Stripe key and `convex dev` + `vite dev` are up with
  the ordering toggle on
- **THEN** seeding, QR generation, scan, order, and `testPay` all succeed, the live tracker
  shows a paid badge, and the command-center board shows the order with `paymentStatus: "paid"`

### Requirement: Per-table QR generation works
The system SHALL generate a unique, active QR code per table that encodes a scannable URL
resolving to that table.

#### Scenario: Generate for one table
- **WHEN** a manager invokes `qrCodes.generateForTable` for a table with no active code
- **THEN** an active `qrCodes` row is created, the table's `activeQrCodeId` points to it, and
  the seating page renders an SVG for the encoded URL

#### Scenario: Bulk-generate fills missing codes
- **WHEN** a manager invokes `qrCodes.bulkGenerate`
- **THEN** every active table that lacks an active code gets one; tables that already have one
  are left untouched

#### Scenario: A scanned token binds the guest to its table
- **WHEN** a guest visits `/t/<token>` for an active token
- **THEN** `seating.openSessionFromScan` opens (or resumes) a `tableSession`, marks the table
  `occupied`, and the landing page shows the valid card with the table label and an "Order"
  call-to-action

### Requirement: A scanned guest can order and pay without money
A guest who arrived by QR SHALL be able to build a cart, submit a dine-in order bound to
their table, and settle it as paid via the no-money `testPay` seam.

#### Scenario: Order is bound to the scanned table
- **WHEN** a scanned guest adds items and submits on `/order`
- **THEN** the created order carries the scanned `tableId` and the table's label as
  `tableNumber`, with `source: "qr"` and `orderType: "dine_in"`

#### Scenario: testPay settles without money in dev
- **WHEN** no `STRIPE_SECRET_KEY` is set and `paymentState.testPay` is invoked on an unpaid order
- **THEN** the order's `paymentStatus` becomes `paid`, a `stripe` tender row with a `test:`
  reference is recorded, and a `paid` ledger event is appended

#### Scenario: testPay refuses when live money is configured
- **WHEN** a `STRIPE_SECRET_KEY` IS set and `testPay` is invoked
- **THEN** it throws and does NOT settle the order — real money never takes the test path

#### Scenario: Paid state shows on both surfaces
- **WHEN** an order is settled paid
- **THEN** the guest's live tracker (`OrderStatus`) shows a paid badge, and the command-center
  board (`CommandBoard`) shows the order with `paymentStatus: "paid"`

### Requirement: The ordering kill switch gates the flow
The `/order` page SHALL remain dark (coming-soon) until a manager flips `orderingEnabled` on;
only then are order mutations reachable from the UI.

#### Scenario: Ordering off
- **WHEN** `orderingEnabled` is false (or unset) and a guest visits `/order`
- **THEN** the coming-soon surface renders and no order can be submitted

#### Scenario: Ordering on
- **WHEN** a manager sets `orderingEnabled` to true via `/admin`
- **THEN** `/order` renders the menu/cart and submission is enabled
