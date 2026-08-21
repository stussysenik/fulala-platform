## MODIFIED Requirements

### Requirement: A pick lane the KDS does not show
The command center SHALL render a pick lane for paid `retail` orders listing SKU, pack
size, quantity, and collection time, and SHALL exclude retail orders from the KDS query
entirely. A pick lane is a rendering of the same board query filtered by type — no second
source.

#### Scenario: Retail order appears in the pick lane only
- **WHEN** a retail order's payment settles
- **THEN** it appears in the pick lane with SKU, pack, quantity, and collection
- **AND** it is absent from the KDS queue at every lead time

#### Scenario: Handover completes the order
- **WHEN** staff hand the goods over from the command center
- **THEN** the order moves to its terminal state
- **AND** a ledger event records the handover

### Requirement: Low stock surfaces on the command center before it is zero
The command center SHALL state when a retail SKU falls below its configured low-stock
threshold, so the signal reaches staff before the SKU hits zero.

#### Scenario: Low-stock signal on the board
- **WHEN** a SKU's on-hand count drops below its low-stock threshold
- **THEN** the command center names the SKU and its remaining count
