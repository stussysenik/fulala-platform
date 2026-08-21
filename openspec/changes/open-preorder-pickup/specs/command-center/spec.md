## MODIFIED Requirements

### Requirement: Scheduled preorders are visible before the kitchen sees them
The command center SHALL show a paid `preorder` as scheduled from the moment it is paid,
before its KDS lead time arrives, so the day's committed demand is legible in advance.

#### Scenario: The evening is visible in the morning
- **WHEN** three preorders for 18:00 are paid by 11:00
- **THEN** all three appear on the command center by 11:00 marked scheduled
- **AND** none appears in the KDS queue until its lead time

### Requirement: Arrival and handover from the command center
The command center SHALL let staff find a preorder by daily number or contact name, complete
collection as a handover, bind eat-in to a table, and mark a no-show.

#### Scenario: Find by daily number
- **WHEN** a staff member searches the command center for a daily order number
- **THEN** the matching preorder is surfaced with its fulfilment and slot
- **AND** the legal actions for its state and the user's role are offered

#### Scenario: No-show is visible on the board
- **WHEN** a paid preorder passes its slot by the no-show window
- **THEN** it remains on the command center marked as a no-show
- **AND** it is not silently completed or hidden
