## ADDED Requirements

### Requirement: Guest self-service table reservation
The system SHALL let a guest reserve a table without staff acting for them: pick a date, a
time slot, a party size, and a specific table, and confirm only when that table is free for
that slot. Availability SHALL be live — a table taken by another guest or by a prepaid
preorder is not offerable.

#### Scenario: Guest reserves a free table
- **WHEN** a guest picks a free table for a slot inside opening hours
- **THEN** the reservation is created in `held` status
- **AND** the slot's remaining table count decreases by one

#### Scenario: Guest cannot double-book a table
- **WHEN** a guest picks a table that is already held or confirmed for that slot
- **THEN** the table is shown unavailable with the reason
- **AND** no reservation is created

#### Scenario: Reservation outside opening hours is refused
- **WHEN** a guest picks a slot on a closed day or outside trading hours
- **THEN** the slot is not offered
- **AND** the calendar shows the day as closed

### Requirement: Combined reserve + prepay in one atomic flow
The SYSTEM SHALL let a guest order items, reserve a table and slot, and pay in a single
journey, and SHALL commit the reservation and the order together only when payment settles.
A failure at any leg SHALL leave no half-state: no paid order without a confirmed
reservation, no held reservation without a paid order beyond a short TTL.

#### Scenario: Happy path — reserve, order, pay
- **WHEN** a guest completes items + slot + table + Stripe payment
- **THEN** a `held` reservation and an `active` `preorder` are written bound together
- **AND** on webhook settlement the reservation becomes `confirmed` and the order `paid`
- **AND** the ledger records `reserved`, then `paid`, then `confirmed` as distinct events

#### Scenario: Payment fails after reservation+order are held
- **WHEN** the guest's payment is declined after the reservation and order are written
- **THEN** the held reservation is released by the TTL job
- **AND** the order is cancelled
- **AND** the ledger records the release, not a confirmation

#### Scenario: Slot fills between selection and submit
- **WHEN** the last place in a slot is taken by a concurrent guest before this guest submits
- **THEN** the binding mutation re-checks capacity and aborts
- **AND** no reservation, order, or payment is left behind
- **AND** the guest is shown the nearest available slots

### Requirement: One capacity truth for preorder and reservation
The system SHALL count kitchen capacity (items/orders per slot) and table capacity
(seats per slot) from one pure module, so a preorder and a reservation cannot together
exceed what the restaurant can serve.

#### Scenario: Preorder and reservation share kitchen capacity
- **WHEN** a slot has kitchen capacity for 10 orders and 8 are prepaid preorders
- **THEN** at most 2 more orders (preorder OR reserve-and-prepay) are accepted for that slot

#### Scenario: Table and kitchen capacity enforced together
- **WHEN** tables are free but kitchen capacity is full for a slot
- **THEN** the slot is refused for both preorders and reservations
- **AND** the refusal names the constraint that bound

### Requirement: Held reservations expire, not linger
The system SHALL release any reservation still in `held` status past a configured window
(e.g. 15 minutes) without a confirming payment, returning its table and kitchen capacity to
the pool, and SHALL record the release in the ledger.

#### Scenario: Held reservation expires
- **WHEN** a `held` reservation passes its TTL without settlement
- **THEN** the release job sets it to `cancelled`
- **AND** its table and kitchen capacity are returned
- **AND** the ledger records `reservation_released`

### Requirement: Calendar schedule is a live projection
The system SHALL present a calendar of availability (days, slots, remaining table and
kitchen capacity, open/closed) that is derived on read from slots + committed orders +
committed reservations, and SHALL NOT store a separate calendar that can drift.

#### Scenario: Calendar reflects live state
- **WHEN** a reservation is confirmed or a slot fills
- **THEN** the calendar re-read immediately reflects the new remaining capacity
- **AND** a closed day or full slot is shown as unavailable with the reason

#### Scenario: Calendar is identical for guest and staff
- **WHEN** a guest and a planner view the same day
- **THEN** they see identical availability
- **AND** both render the same pure `calendarForRange` output

## MODIFIED Requirements

### Requirement: Qerko settles a reserved dine-in order
The system SHALL allow Qerko to settle a `dine_in` order that is bound to a reservation
(eat-in at a reserved table), identical in downstream treatment to a counter Qerko
payment. Settlement confirms the reservation.

#### Scenario: Qerko confirms a reserved order
- **WHEN** a verified Qerko callback settles a reserved eat-in order
- **THEN** the reservation becomes `confirmed`
- **AND** the order is `paid` with `tender: "qerko"`
- **AND** the ledger records `paid` and `confirmed`

### Requirement: The lifecycle does not branch on surface
The system SHALL NOT make any reservation, order, payment, or ledger behaviour conditional
on whether the request came from Svelte web or the Expo guest shell. The domain is shared;
only the adapter differs.

#### Scenario: Same flow from web and shell
- **WHEN** the same reserve+prepay journey runs from Svelte and from Expo
- **THEN** the resulting reservation, order, ledger events, and capacity are identical
