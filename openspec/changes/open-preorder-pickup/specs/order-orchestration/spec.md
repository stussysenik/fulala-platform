## MODIFIED Requirements

### Requirement: The kitchen holds a paid preorder until its prep lead time
The KDS SHALL admit a paid `preorder` into the active queue only at `dueAt −
prepLeadMinutes`. Before that moment the order is visible on the command center as
scheduled and SHALL NOT occupy the KDS prep queue at any earlier lead time.

#### Scenario: Morning order, evening prep
- **WHEN** a preorder for 18:30 is paid at 09:00 and the lead time is 45 minutes
- **THEN** it is absent from the active KDS queue at 12:00
- **AND** it appears at 17:45 at the position its `dueAt` earns

#### Scenario: Pull-forward is a ledger event
- **WHEN** a kitchen user starts a scheduled preorder early
- **THEN** the transition is permitted and recorded as a ledger event
- **AND** the order's `dueAt` is unchanged

### Requirement: Arrival, handover, and no-show
The system SHALL let staff find a paid preorder by its daily number or the guest's contact
name, complete collection as a handover, bind eat-in to a table, and mark a no-show after a
configured window.

#### Scenario: Collection is a handover
- **WHEN** a guest with `fulfilment: "takeaway"` arrives and staff complete the order
- **THEN** the order moves to its terminal state
- **AND** a ledger event records the handover

#### Scenario: Eat-in binds to a table
- **WHEN** a guest with `fulfilment: "eat_in"` arrives and is seated
- **THEN** staff bind the order to a table from the command center
- **AND** the order continues to be served as any dine-in order is

#### Scenario: No-show is marked, never silently completed
- **WHEN** a paid preorder passes its slot by the configured no-show window
- **THEN** it is marked on the command center as a no-show
- **AND** it is not silently completed
