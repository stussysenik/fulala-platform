## ADDED Requirements

### Requirement: A guest orders ahead for a chosen time against the real menu
The system SHALL let a guest place an order for a future slot using items from the live
menu mirror (`sync-live-menu`), pay at order time, and receive a tracker — all without
staff action.

#### Scenario: Preorder placed and paid
- **WHEN** a guest chooses available items, an available slot, and pays successfully
- **THEN** an order is created with `orderType: "preorder"` and `dueAt` equal to the slot
- **AND** the guest receives a tracker link and a daily order number
- **AND** the order appears on the command center as `scheduled`

#### Scenario: Payment fails, nothing is held
- **WHEN** payment does not settle
- **THEN** no slot capacity is consumed and no order is written
- **AND** the guest is told plainly, in their language, that nothing was ordered

### Requirement: Slot math extends the existing pure `slots.ts`
The existing `src/lib/domain/slots.ts` (`generateSlots`, `remainingKitchen`,
`remainingTables`, `calendarForRange`, `ScheduleConfig`) is the single source of truth for
time-slotted capacity. This change EXTENDS it — it does not re-create it — adding only the
preorder-specific behaviors: item-count capacity, DST-correct slot generation against
operating hours, and a `nearestAvailable` projection the loser-helped path reads from. All
extensions stay pure, with zero Convex/Svelte imports.

#### Scenario: Closed day offers nothing
- **WHEN** a guest opens the flow for a day the restaurant is closed (in
      `ScheduleConfig.closedDates`)
- **THEN** no slots are offered and the reason is stated

#### Scenario: Full slot is not offered
- **WHEN** a slot has reached its configured capacity (in orders or in items)
- **THEN** it is rendered unavailable before selection

#### Scenario: DST day yields the correct slot count
- **WHEN** the day is a DST transition (23h or 25h)
- **THEN** `generateSlots` returns the slot count the hours actually contain, not a
      hardcoded 24h count

#### Scenario: Extensions do not mutate inputs
- **WHEN** any extended slot function is called
- **THEN** it returns the same result on identical input and does not mutate its arguments

### Requirement: Preorder lifecycle extends the existing order lifecycle machine
The existing `src/lib/domain/orderStateMachine.ts` (`ALLOWED_TRANSITIONS`, `SKIPPED_STATES`,
`nextStatus`, `assertTransitionForType`, `projectStatus`) is the single spine for all order
types. This change EXTENDS it — it does not re-create it — adding the preorder-specific
states `scheduled`, `admitted`, `pulled_forward`, and `noshow` to the adjacency map, with
`scheduled` as the preorder entry state (a preorder is `scheduled` the instant it is paid,
never `active`). `nextStatus` walks past skipped states as it does for retail; the admission
edge `scheduled → admitted` is guarded by a pure predicate `admissionOpen(dueAt, prepLeadMinutes,
now)` the shell reads, not a timer in the core. Illegal transitions throw via the existing
`assertTransitionForType`.

#### Scenario: Kitchen holds a not-yet-due order
- **WHEN** a preorder for 18:30 is paid at 11:00 (lead time 45m)
- **THEN** it is `scheduled` on the command center all day
- **AND** `admissionOpen(18:30, 45, now)` is false until 17:45, at which point staff may
      admit it and it enters the KDS queue

#### Scenario: Pull forward is permitted, dueAt unchanged
- **WHEN** a kitchen user starts a scheduled preorder early
- **THEN** the transition to `pulled_forward` is permitted and recorded as a ledger event
- **AND** `dueAt` is unchanged

#### Scenario: No-show is a timed transition
- **WHEN** a paid preorder passes its slot by the configured no-show window
- **THEN** it transitions to `noshow` and is NOT silently completed

#### Scenario: Illegal transition is rejected
- **WHEN** a caller attempts `scheduled → served`
- **THEN** `assertTransitionForType` throws, the state is unchanged, and a ledger event
      naming the rejection is appended

### Requirement: Capacity enforcement is atomic and the loser is helped
The submit mutation SHALL re-check the slot inside the same transaction that writes the
order, using the pure `remainingKitchen`/`remainingTables`. A race for the last place SHALL
let exactly one succeed; the losing error payload names the nearest available slots from the
extended `slots.ts`.

#### Scenario: Two submits for the last place
- **WHEN** two guests submit for the final place in a slot in the same tick
- **THEN** exactly one order is written and one slot consumed
- **AND** the losing call throws with the nearest available slots named
- **AND** the loser captured no payment

### Requirement: Arrival and handover
Staff MAY find a preorder by daily number or contact name from the command center. Eat-in
binds the order to a table (from the floor plan); collection completes it as a handover.

#### Scenario: Eat-in arrival binds a table
- **WHEN** a guest with `fulfilment: "eat_in"` arrives
- **THEN** staff bind the order to a table from the command center
- **AND** it continues as any dine-in order is served

#### Scenario: Collection is a terminal handover
- **WHEN** a guest with `fulfilment: "takeaway"` arrives
- **THEN** staff complete the order as a handover recorded in the ledger

### Requirement: Every refusal is readable and translated
Every refusal — full slot, closed day, past cutoff, unavailable item — SHALL be stated in
plain Czech, English, and Chinese, naming what to do instead. Strings live in the existing
`src/lib/i18n` dictionary.

#### Scenario: Refusal names the alternative
- **WHEN** a slot is refused as full
- **THEN** the message names the nearest available slots in the guest's language
