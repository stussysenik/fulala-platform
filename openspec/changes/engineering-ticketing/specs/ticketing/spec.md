## ADDED Requirements

### Requirement: Work is tracked as tickets with a clean status workflow
The system SHALL provide a ticket — a unit of restaurant work (a repair, a deep-clean,
a stock count, a menu change, a complaint) — with `title`, `description`, `status`,
`priority`, `area`, `assignee`, `reporter`, `dueAt`, and timestamps. Status moves through
a small, explicit workflow: `open → in_progress → done`, with `blocked` and `cancelled`
as branches. Only legal transitions are allowed (a `done` ticket reopens to `open`; a
terminal ticket cannot skip to `in_progress`). The workflow rules live in a PURE module
(`ticketWorkflow`) so they are unit-testable and shared by the mutation guards.

#### Scenario: A new ticket starts open
- **WHEN** a ticket is created
- **THEN** its status is `open` and `reporter` is the acting user

#### Scenario: Legal transitions are accepted
- **WHEN** a ticket moves `open → in_progress → done`
- **THEN** each transition succeeds

#### Scenario: An illegal transition is rejected
- **WHEN** a ticket moves `done → in_progress` (skipping open)
- **THEN** the mutation throws and the status is unchanged

#### Scenario: A blocked ticket can unblock to in_progress
- **WHEN** a ticket moves `in_progress → blocked → in_progress`
- **THEN** both transitions succeed

#### Scenario: A done ticket reopens to open
- **WHEN** a `done` ticket is reopened
- **THEN** its status becomes `open`

### Requirement: Every ticket change is an append-only activity event
The system SHALL record every status change, assignment, comment, and field edit as an
append-only `ticketEvents` row (who, what, the before/after, when) — the same
hash-chained provenance model as `orderLedger`. A ticket's full history is reconstructable
from its events. Events are never updated or deleted.

#### Scenario: A status change writes an event
- **WHEN** a ticket moves `open → in_progress`
- **THEN** a `ticketEvents` row of type `status_changed` exists with `from="open"`
      `to="in_progress"` and the acting user

#### Scenario: A comment writes an event
- **WHEN** a comment is added to a ticket
- **THEN** a `ticketEvents` row of type `commented` exists with the comment body

### Requirement: Tickets are listed, filtered, and role-gated
The system SHALL expose a `listTickets({status, assignee, area, mine})` query returning
tickets newest-first with optional filters, and a `ticketSummary` query returning counts by
status (the board's header numbers). Creating a ticket requires `WAITER_PLUS`; changing
status/assigning requires being the assignee or `MANAGER_PLUS`; commenting requires
`WAITER_PLUS`. The data is read by `KITCHEN_PLUS` (every logged-in staff sees the board).

#### Scenario: listTickets filters by status
- **WHEN** `listTickets({status:"open"})` runs
- **THEN** only open tickets are returned, newest first

#### Scenario: A waiter can create and comment but not assign to others
- **WHEN** a waiter creates a ticket and comments
- **THEN** both succeed; assigning to another user requires a manager

#### Scenario: ticketSummary counts by status
- **WHEN** there are 3 open, 2 in_progress, 5 done tickets
- **THEN** `ticketSummary()` returns `{open:3, in_progress:2, done:5, blocked:0, cancelled:0}`

### Requirement: The board is a faithful projection of ticket state
The admin ticket board (`/admin/tickets`) SHALL render the same data the queries return —
a column per status (the kanban), a header with the summary counts, and a ticket's
activity timeline from its events. It is a read of the queries, never a second source of
truth. (The board UI is a follow-up slice; this change delivers the data layer + tests.)

#### Scenario: The board header matches ticketSummary
- **WHEN** the board loads
- **THEN** the header counts equal `ticketSummary()` for the same data
