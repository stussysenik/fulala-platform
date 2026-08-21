## MODIFIED Requirements

### Requirement: Delivery rows carry address, zone, promised arrival, and courier
The command center SHALL render every open `delivery` order with its address, resolved zone,
promised arrival time, and assigned courier, and SHALL offer the actions legal from its
state and the acting user's role: assign courier, mark departed, mark delivered, mark
failed.

#### Scenario: Assignment from the board
- **WHEN** a manager assigns a courier to a ready delivery from the command center
- **THEN** the name appears on the row and in the ledger event

#### Scenario: Courier actions are role-gated server-side
- **WHEN** a waiter attempts to assign a courier or mark a delivery departed
- **THEN** the mutation throws
- **AND** the order is unchanged

#### Scenario: An out-for-delivery order stays visible
- **WHEN** a delivery enters `out_for_delivery`
- **THEN** it remains on the command center until it reaches a terminal state
- **AND** a failed delivery stays with its reason visible
