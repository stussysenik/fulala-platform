## MODIFIED Requirements

### Requirement: Delivery adds a handoff state between ready and terminal
The system SHALL add `out_for_delivery` to the allowed-transition map, reachable only from
`ready` and only for `orderType: "delivery"`. A `dine_in`, `preorder`, or `retail` order
entering it throws. Departure, delivery, and failed-delivery are ledger events carrying the
courier and a timestamp; delivered is terminal.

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

### Requirement: Delivery fields are validated and dueAt is server-derived
The system SHALL require `address`, `contact name`, `contact phone`, and `promisedAt` on
every `delivery` order at the mutation boundary, and SHALL compute `dueAt` server-side as
`promisedAt − zone.travelMinutes`. A zone whose allowance would put `dueAt` in the past is
refused, naming the earliest possible arrival.

#### Scenario: Kitchen cooks to ready-by, guest sees arrive-by
- **WHEN** a guest chooses a 19:00 arrival in a zone with a 25-minute allowance
- **THEN** the order's `dueAt` is 18:35
- **AND** the guest's tracker states 19:00

#### Scenario: Slot too soon is refused
- **WHEN** a guest chooses an arrival so soon that `dueAt` would be in the past
- **THEN** the submit is refused naming the earliest possible arrival
- **AND** no order is written
