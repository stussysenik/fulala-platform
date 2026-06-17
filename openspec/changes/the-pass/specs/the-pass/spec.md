## ADDED Requirements

### Requirement: Live service board
The system SHALL expose a single reactive board of every active order with its
line items, so all station views share one subscription.

#### Scenario: Active orders with items
- **WHEN** a client subscribes to `orders.serviceBoard`
- **THEN** it receives every order in `submitted`, `confirmed`, `preparing`, `ready`, or `served`, each with its `orderItems` and resolved `tableName`, oldest first
- **AND** completed and cancelled orders are excluded

### Requirement: Station-flavored service views
The system SHALL render `/service/[slug]` as a constrained view defined by a
station registry, showing only the tickets that station owns and only its legal
forward actions.

#### Scenario: Kitchen sees its tickets
- **WHEN** an operator opens `/service/kitchen`
- **THEN** only tickets in `submitted`/`confirmed`/`preparing` appear
- **AND** each shows the single forward action for its status (Accept / Start cooking / Plate up)

#### Scenario: Unknown slug
- **WHEN** the slug matches no station
- **THEN** the page explains it is unknown and lists the available stations

#### Scenario: Switch role
- **WHEN** the operator picks another station in the switcher
- **THEN** the view reflavors to that station (kitchen → expo → floor → pass)

### Requirement: Advance tickets along legal transitions with live feedback
The system SHALL advance a ticket only along edges the order machine permits,
guarded by optimistic concurrency, and reflect the change to every subscriber
without a reload.

#### Scenario: Tap advances and propagates
- **WHEN** a station taps a ticket's action
- **THEN** `orders.transitionOrder` is called with the ticket's `stateVersion`
- **AND** on success the ticket moves to the next status and disappears from / appears in the relevant station boards live

#### Scenario: Stale version is rejected
- **WHEN** two operators act on the same ticket and the second carries a stale `stateVersion`
- **THEN** the backend rejects the second write and the live board refreshes to the winning state

#### Scenario: Blocked-but-legal transition is explained
- **WHEN** a `served → completed` close-out is attempted on an unsettled order
- **THEN** the action surfaces the settlement-required reason rather than failing silently
