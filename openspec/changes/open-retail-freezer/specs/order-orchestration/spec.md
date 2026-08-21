## MODIFIED Requirements

### Requirement: Stock moves only through recorded movements, inside existing mutations
The system SHALL decrement a retail SKU's on-hand count only inside the mutation that
settles the order's payment (a `sold` movement referencing the order), and SHALL restore it
only inside the mutations that cancel or refund a paid retail order before handover (a
`restored` movement referencing the original). Stock is never patched directly.

#### Scenario: Payment decrements stock
- **WHEN** a retail order's payment settles
- **THEN** each SKU's on-hand count decreases by the quantity ordered
- **AND** a `sold` movement is recorded against the order

#### Scenario: Refund restores stock
- **WHEN** a paid retail order is cancelled or refunded before handover
- **THEN** each SKU's on-hand count increases by the quantity
- **AND** a `restored` movement is recorded referencing the original

#### Scenario: On-hand equals the fold of movements
- **WHEN** the stock of any SKU is audited
- **THEN** the on-hand count equals the sum of its recorded movements

### Requirement: Retail capacity re-checks stock inside the submit mutation
The `retail` branch of `assertCapacity` SHALL re-check every SKU's on-hand count inside the
same mutation that writes the order, so two guests buying the last pack produce exactly one
success; the loser throws with the SKU named and captures no payment. A mixed basket
(retail SKU + menu item) throws at the mutation boundary and writes nothing.

#### Scenario: Last pack sells once
- **WHEN** two submits race for the last pack of a SKU
- **THEN** exactly one succeeds, the other throws naming the SKU
- **AND** the failing call captured no payment

#### Scenario: Mixed basket is refused
- **WHEN** a submit mixes a retail SKU with a cooked menu item
- **THEN** the mutation throws
- **AND** no order is written
