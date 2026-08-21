# Preorder

The `preorder` order type: a guest orders ahead for a chosen slot, pays at order time, and
the food is ready when they walk in. Slots are generated from opening hours and refuse when
full; the order is prepaid before it ever reaches the kitchen.

## Requirements

### Requirement: A guest orders ahead for a chosen time
The system SHALL let a guest place an order for a future slot, pay for it at order time, and
receive a tracker for it, without any staff action.

#### Scenario: Preorder placed and paid
- **WHEN** a guest chooses items, an available slot, and pays successfully
- **THEN** an order is created with `orderType: "preorder"` and `dueAt` equal to the slot
- **AND** the guest receives a tracker link and a daily order number
- **AND** the order appears on the command center as scheduled

#### Scenario: Payment fails, no order is held
- **WHEN** payment does not settle
- **THEN** no slot capacity is consumed
- **AND** the guest is told plainly, in their language, that nothing was ordered

### Requirement: Slots are generated from opening hours and refuse when full
The system SHALL offer only slots that fall inside opening hours, are outside the cutoff,
and have remaining capacity. Availability SHALL be computed server-side and re-checked at
submit.

#### Scenario: Closed day offers nothing
- **WHEN** a guest opens the preorder flow for a day the restaurant is closed
- **THEN** no slots are offered
- **AND** the reason is stated

#### Scenario: Full slot is not offered
- **WHEN** a slot has reached its configured capacity
- **THEN** it is rendered as unavailable before the guest can select it

#### Scenario: Slot fills between choosing and paying
- **WHEN** the last place in a slot is taken while a guest is at checkout
- **THEN** the submit is refused with the reason named
- **AND** the guest is offered the nearest available slots
- **AND** no payment is captured

#### Scenario: Cutoff closes a slot
- **WHEN** a slot starts sooner than the configured cutoff
- **THEN** it is not offered, regardless of remaining capacity

### Requirement: A preorder is prepaid before it reaches the kitchen
The system SHALL hold a preorder in the submitted state until its payment settles, and SHALL
NOT place it in any kitchen queue before then.

#### Scenario: Unsettled preorder never reaches the pass
- **WHEN** a preorder's payment has not settled
- **THEN** it does not appear in the KDS queue at any lead time
- **AND** the command center shows it as awaiting payment

### Requirement: The kitchen sees a preorder when it is time to cook it
The system SHALL admit a paid preorder into the KDS queue at its `dueAt` minus the
configured prep lead time, and SHALL show it on the command center as scheduled before then.

#### Scenario: Morning order, evening prep
- **WHEN** a preorder for 18:30 is paid at 09:00 and the lead time is 45 minutes
- **THEN** it is visible on the command center all day, marked scheduled
- **AND** it enters the KDS queue at 17:45

#### Scenario: The kitchen can pull one forward
- **WHEN** a kitchen user starts a scheduled preorder early
- **THEN** the transition is permitted and recorded as a ledger event
- **AND** the order's `dueAt` is unchanged

### Requirement: Arrival and handover
The system SHALL let staff find a preorder by daily number or contact name from the command
center, and complete it as a handover for collection or as a service for eat-in.

#### Scenario: Guest collects
- **WHEN** a guest with `fulfilment: "takeaway"` arrives and staff complete the order
- **THEN** the order moves to its terminal state
- **AND** the handover is recorded as a ledger event

#### Scenario: Guest eats in
- **WHEN** a guest with `fulfilment: "eat_in"` arrives and is seated
- **THEN** staff bind the order to a table from the command center
- **AND** the order continues to be served as any dine-in order is

#### Scenario: Guest never arrives
- **WHEN** a paid preorder passes its slot by the configured no-show window
- **THEN** it is marked on the command center as a no-show
- **AND** it is not silently completed

### Requirement: Guest-facing refusals are readable and translated
The system SHALL state every refusal — full slot, closed day, past cutoff, unavailable item
— in plain language in Czech, English, and Chinese, naming what to do instead.

#### Scenario: Refusal names the alternative
- **WHEN** a slot is refused as full
- **THEN** the message names the nearest available slots
- **AND** it is rendered in the guest's selected language
