## ADDED Requirements

### Requirement: Packaged goods are sold from stock, not from the kitchen
The system SHALL sell retail SKUs as `orderType: "retail"` orders that never enter a kitchen
queue and never occupy a prep state.

#### Scenario: Retail order skips preparation
- **WHEN** a paid retail order is submitted
- **THEN** it moves directly to `ready`
- **AND** it is absent from the KDS queue at every lead time
- **AND** the ledger records the skip with reason `retail: no prep`

#### Scenario: Retail order is picked, not cooked
- **WHEN** a retail order is open
- **THEN** the command center shows it in a pick lane listing SKU, pack size, and quantity
- **AND** the kitchen board does not show it

#### Scenario: A retail basket holds retail SKUs only
- **WHEN** a submit mixes a retail SKU with a menu item
- **THEN** the mutation throws
- **AND** no order is written

#### Scenario: Preparing is unreachable for retail
- **WHEN** a caller attempts to move a `retail` order into `preparing`
- **THEN** the machine rejects it and the order is unchanged

### Requirement: Stock is an immutable movement ledger; on-hand is derived
The system SHALL hold every stock change as an immutable movement row and SHALL derive the
on-hand count as the sum of a SKU's movements. Movement kinds: `sold`, `restored`,
`received`, `adjusted`. An adjustment with no reason is refused.

#### Scenario: On-hand equals the sum of movements
- **WHEN** the stock of any SKU is audited
- **THEN** the on-hand count equals the sum of its recorded movements
- **AND** no separate counter is the source of truth

#### Scenario: Payment decrements stock
- **WHEN** a retail order's payment settles
- **THEN** each SKU's movements include a `sold` movement for the quantity
- **AND** the derived on-hand decreases by that quantity

#### Scenario: Refund restores stock
- **WHEN** a paid retail order is cancelled or refunded before handover
- **THEN** a `restored` movement references the original and the on-hand increases

#### Scenario: Staff adjustment states a reason
- **WHEN** a manager adjusts a count
- **THEN** the movement records the actor, the delta, and a reason
- **AND** an adjustment with no reason is refused at the mutation boundary

#### Scenario: Movement math is pure
- **WHEN** `onHand(movements)` is called with the same input twice
- **THEN** it returns the same count and does not mutate the input

### Requirement: Stock enforcement is atomic and the loser is told what remains
The submit mutation SHALL re-check stock inside the same transaction that writes the order
and decrements it. A race for the last pack SHALL let exactly one winner; the loser is
refused with the SKU named and the remaining quantity shown. No payment is captured on the
losing side.

#### Scenario: Out of stock before selection
- **WHEN** a SKU's on-hand is zero
- **THEN** the guest surface renders it unavailable and cannot add it

#### Scenario: Last pack sold during checkout
- **WHEN** the last pack sells while a guest is at checkout
- **THEN** the submit is refused with the SKU named and the remaining quantity shown
- **AND** no payment is captured

#### Scenario: Quantity exceeds stock
- **WHEN** a guest requests more units than are on hand
- **THEN** the submit is refused naming the SKU and the available quantity

#### Scenario: Concurrent last-pack race
- **WHEN** two guests submit for the final pack in the same tick
- **THEN** exactly one order is written and one `sold` movement recorded
- **AND** the loser is refused with the remaining quantity (0)

### Requirement: Retail decrement runs in an effect with retry
The decrement-on-sell SHALL run inside the `effect.ts` wrapper so a transient write failure
retries. A decrement that exhausts its retries leaves the order unwritten (no sale without
a recorded movement) and logs the failure observably.

#### Scenario: Transient failure retries
- **WHEN** the first decrement write fails transiently
- **THEN** the effect retries and the eventual success records exactly one `sold` movement

#### Scenario: All retries exhausted
- **WHEN** every attempt fails
- **THEN** no order is written and no movement recorded
- **AND** the failure is logged observably

### Requirement: Retail is prepaid and collected
The system SHALL require settlement before a retail order is picked, and SHALL complete it
as a handover at collection.

#### Scenario: Unpaid retail order is not picked
- **WHEN** a retail order's payment has not settled
- **THEN** it does not appear in the pick lane
- **AND** its stock is not decremented

#### Scenario: Collection completes the order
- **WHEN** staff hand the goods over from the command center
- **THEN** the order moves to its terminal state
- **AND** the handover is recorded as a ledger event

### Requirement: A stock tool for staff
A staff surface SHALL list every SKU with on-hand, low-stock state, and movement history,
and allow receiving and adjusting with a recorded reason. Access is manager and above.

#### Scenario: Receiving a delivery
- **WHEN** a manager records 40 packs received
- **THEN** a `received` movement records the actor and time
- **AND** the derived on-hand increases by 40

#### Scenario: Waiter cannot change stock
- **WHEN** a `waiter` attempts a stock movement
- **THEN** the mutation throws
- **AND** no count changes

#### Scenario: Low stock is visible before it is zero
- **WHEN** a SKU falls below its configured low-stock threshold
- **THEN** the command center and the stock tool both say so
