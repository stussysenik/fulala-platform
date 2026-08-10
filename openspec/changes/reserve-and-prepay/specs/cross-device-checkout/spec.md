## ADDED Requirements

### Requirement: QR→order→checkout proven end-to-end against the real backend
The system SHALL have a simulated end-to-end harness that drives the *real* Convex flow —
resolve QR token → create order → add items → create payment intent → settle via the
signature-verified webhook → assert the ledger reaches `paid` and the kitchen board emits
the order — and that is green before the checkout is claimed to work. The harness SHALL be
deterministic (Stripe test mode / test clocks, not the public network) and run in CI.

#### Scenario: Full card path is green
- **WHEN** the harness runs the QR→add→pay→settle sequence against the dev deployment
- **THEN** the order's derived payment status is `paid`
- **AND** the ledger contains exactly one `paid` event for that order
- **AND** the order appears on the command-center board sorted by `dueAt`

#### Scenario: Idempotency is proven, not assumed
- **WHEN** the harness replays the exact same `payment_intent.succeeded` webhook
- **THEN** exactly one payment record and exactly one `paid` ledger event exist
- **AND** the order total is unchanged

#### Scenario: Wallet / payment-request path
- **WHEN** the harness exercises the payment-request (Apple Pay / Google Pay) confirm path
- **THEN** settlement reaches the same `markPaid` mutation
- **AND** no guest-facing step asks for card details the wallet can supply

### Requirement: Checkout verified on every guest form factor
The system SHALL be verified on the devices a guest actually uses — phone (the QR +
wallet surface), tablet, and desktop — and SHALL assert the visual feedback at each step
(cart → processing → paid → kitchen ticket / reservation confirmed) on each. A defect that
only appears on one form factor is a defect, not an edge case.

#### Scenario: Phone — QR scan to paid
- **WHEN** the harness (or device run) scans a live QR on a phone and pays
- **THEN** the tracker shows processing, then paid, within the promised latency
- **AND** the kitchen board updates in real time without a reload

#### Scenario: Tablet and desktop parity
- **WHEN** the same checkout is run at tablet (768px) and desktop (1440px) widths
- **THEN** every state transition and string matches the phone flow
- **AND** no layout overflow or hidden control blocks the payment step

#### Scenario: Refusals render on every surface
- **WHEN** a slot is full or a payment is declined on phone, tablet, and desktop
- **THEN** the refusal is shown in the guest's language with the actionable next step
- **AND** no surface dumps a raw error or hangs in a loading state

### Requirement: Checkout is fast
The system SHALL return the payment sheet within a bounded time of the guest tapping pay, and
SHALL show the first feedback (processing state) within one render frame of the tap, so the
guest never doubts the tap registered. "Fast" is measured, not asserted by feel.

#### Scenario: First feedback is immediate
- **WHEN** the guest taps pay
- **THEN** the processing state is visible within one frame (optimistic UI)
- **AND** the Stripe confirm runs in parallel, not in series after the render

#### Scenario: Time-to-paid is bounded
- **WHEN** a guest pays by card or wallet on a nominal connection
- **THEN** the time from tap to `paid` is under the documented budget
- **AND** the budget is recorded in this spec and checked by the harness
