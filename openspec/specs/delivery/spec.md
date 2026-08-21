# Delivery

The `delivery` order type: a guest orders to an address, pays now, and a named courier
carries it. It is constrained to configured zones, adds a courier/handoff state, and keeps
the same lifecycle as every other order type.

## Requirements

### Requirement: A delivery order carries an address and a promised arrival
The system SHALL require an address, a contact name, and a phone on every `delivery` order,
and SHALL store the guest's promised arrival time alongside a `dueAt` of that time minus the
zone's travel allowance.

#### Scenario: Kitchen cooks to ready-by, guest sees arrive-by
- **WHEN** a guest chooses a 19:00 arrival in a zone with a 25-minute allowance
- **THEN** the order's `dueAt` is 18:35
- **AND** the guest's tracker states 19:00

#### Scenario: Missing address is refused
- **WHEN** a delivery order is submitted without an address
- **THEN** the mutation throws naming the missing field
- **AND** no order is written

### Requirement: Delivery is constrained to configured zones
The system SHALL accept a delivery only to an address inside a configured zone, and SHALL
apply that zone's fee, minimum order value, and travel allowance.

#### Scenario: Address outside every zone
- **WHEN** a guest enters an address no zone covers
- **THEN** they are told before reaching payment that the address is outside the delivery area
- **AND** no payment is captured

#### Scenario: Below the zone minimum
- **WHEN** a basket is below the zone's minimum order value
- **THEN** the submit is refused stating the minimum and the shortfall

#### Scenario: Fee is server-computed
- **WHEN** an order is priced
- **THEN** the delivery fee comes from the zone on the server
- **AND** a client-supplied fee is never accepted

### Requirement: Delivery adds a handoff state
The system SHALL add `out_for_delivery` between `ready` and the terminal state for `delivery`
orders only, recording the courier and the departure time, and SHALL record the delivered
time at completion.

#### Scenario: Departure recorded
- **WHEN** staff mark a ready delivery as out for delivery and name the courier
- **THEN** the order enters `out_for_delivery` with courier and time recorded
- **AND** a ledger event captures it

#### Scenario: Handoff state is delivery-only
- **WHEN** a `dine_in`, `preorder`, or `retail` order is moved to `out_for_delivery`
- **THEN** the mutation throws
- **AND** the order is unchanged

#### Scenario: Delivered is terminal and timed
- **WHEN** a courier's delivery is marked complete
- **THEN** the order reaches its terminal state with a delivered time
- **AND** the ledger records it

#### Scenario: Failed delivery is recorded, not hidden
- **WHEN** a delivery cannot be completed
- **THEN** it is recorded with a reason and remains visible on the command center
- **AND** it is not silently completed

### Requirement: The courier is a named person on the order
The system SHALL let staff assign a courier by name from the command center, and SHALL NOT
require any dispatch system, courier application, or location tracking.

#### Scenario: Assignment from the board
- **WHEN** a manager assigns a courier to a ready delivery
- **THEN** the name appears on the row and in the ledger event

#### Scenario: No location is collected
- **WHEN** a delivery is in progress
- **THEN** no courier or guest location data is stored

### Requirement: The guest tracker states the promise, not a map
The system SHALL show a delivery guest their promised arrival time and their order's state,
in their language, without any live location display.

#### Scenario: Out for delivery is visible to the guest
- **WHEN** an order enters `out_for_delivery`
- **THEN** the guest's tracker states it and repeats the promised arrival time
