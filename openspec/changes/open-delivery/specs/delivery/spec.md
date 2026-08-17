## ADDED Requirements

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

### Requirement: Zone geometry is pure; zone application is server-side
Point-in-zone determination SHALL be a pure function of `{ address, zones }`. The fee,
minimum, and travel allowance come from the matched zone on the server; a client-supplied
fee is never accepted. Zone matching is new logic in `src/lib/domain/zones.ts` — it
extends the domain's pure-functional core alongside `slots.ts` and `orderStateMachine.ts`
and imports nothing from Convex or Svelte.

#### Scenario: Address outside every zone
- **WHEN** a guest enters an address no zone covers
- **THEN** they are told before reaching payment that the address is outside the delivery
      area, with the boundary stated
- **AND** no payment is captured

#### Scenario: Below the zone minimum
- **WHEN** a basket is below the zone's minimum order value
- **THEN** the submit is refused stating the minimum and the shortfall

#### Scenario: Fee is server-computed
- **WHEN** an order is priced
- **THEN** the delivery fee comes from the zone on the server
- **AND** a client-supplied fee is never accepted

#### Scenario: Zone math is pure
- **WHEN** `matchZone(address, zones)` is called with the same input twice
- **THEN** it returns the same result and does not mutate its arguments

### Requirement: Delivery extends the existing order lifecycle machine with a handoff state
The existing `src/lib/domain/orderStateMachine.ts` is the single spine for all order types.
This change EXTENDS it — it does not re-create it — adding `out_for_delivery` and `failed`
to the adjacency map, with `out_for_delivery` legal only on the path `ready → out_for_delivery`
for `delivery` orders. `SKIPPED_STATES` already gates type-legal states, so a non-delivery
order cannot enter `out_for_delivery`; the machine rejects it and the order is unchanged. The
transition records the courier name and departure time in the ledger event payload. Illegal
transitions throw via the existing `assertTransitionForType`.

#### Scenario: Departure recorded
- **WHEN** staff mark a ready delivery as out for delivery and name the courier
- **THEN** the order enters `out_for_delivery` with courier and time recorded
- **AND** a ledger event captures it

#### Scenario: Handoff state is delivery-only
- **WHEN** a `dine_in`, `preorder`, or `retail` order attempts `out_for_delivery`
- **THEN** `assertTransitionForType` rejects it and the order is unchanged

#### Scenario: Delivered is terminal and timed
- **WHEN** a courier's delivery is marked complete
- **THEN** the order reaches its terminal state with a delivered time
- **AND** the ledger records it

#### Scenario: Failed delivery is recorded, not hidden
- **WHEN** a delivery cannot be completed
- **THEN** it enters `failed` with a reason and remains visible on the command center
- **AND** it is not silently completed

### Requirement: The courier is a named person on the order
Staff MAY assign a courier by name from the command center. No location, dispatch, or
courier application is collected.

#### Scenario: Assignment from the board
- **WHEN** a manager assigns a courier to a ready delivery
- **THEN** the name appears on the row and in the ledger event

#### Scenario: No location is collected
- **WHEN** a delivery is in progress
- **THEN** no courier or guest location data is stored

### Requirement: The guest tracker states the promise, not a map
The tracker SHALL show a delivery guest their promised arrival and their state in their
language, without any live location display.

#### Scenario: Out for delivery is visible to the guest
- **WHEN** an order enters `out_for_delivery`
- **THEN** the tracker states it and repeats the promised arrival time
