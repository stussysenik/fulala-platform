# Command Center

`/admin` is the single live view of every open order across all order types. It is the
product: every other staff surface is a rendering of this same data. Orders are grouped
into one lane per lifecycle state and sorted by `dueAt` within each lane; every row offers
exactly the actions legal from its state and the acting user's role.

## Requirements

### Requirement: One live view of every open order
The system SHALL present, at `/admin`, every open order across every `orderType` in a single
live view, grouped into one lane per lifecycle state and sorted ascending by `dueAt` within
each lane. No order type SHALL be hidden by default.

#### Scenario: All four types on one screen
- **WHEN** a dine-in order, a preorder, a delivery, and a retail pick are all open
- **THEN** all four appear on `/admin` without any filter being set
- **AND** each row states its own type

#### Scenario: Live without a refresh
- **WHEN** a guest submits an order from a table
- **THEN** the row appears on an already-open command center within one second
- **AND** no manual refresh is required

#### Scenario: Empty is stated, not blank
- **WHEN** no orders are open
- **THEN** the view states that plainly rather than rendering an empty grid

### Requirement: Urgency is readable without reading times
The system SHALL render a due-time treatment on every row: due later, due soon (inside the
configured lead time), due now, and overdue. Overdue rows SHALL sort first within their lane
and SHALL be distinguishable without relying on colour alone.

#### Scenario: An overdue order rises
- **WHEN** an order's `dueAt` passes while the board is open
- **THEN** the row moves to the top of its lane
- **AND** its treatment changes to overdue

#### Scenario: Colour is not the only signal
- **WHEN** the board is viewed with colour perception limited
- **THEN** urgency remains readable from text and position

### Requirement: Legal actions only, issued from the row
The system SHALL offer on each row exactly the actions legal from that order's current state
and the acting user's role, and SHALL execute them without navigating away.

#### Scenario: Illegal action is not offered
- **WHEN** an order is in `ready`
- **THEN** no "start preparing" action is rendered on its row

#### Scenario: Forbidden action is refused server-side
- **WHEN** a waiter issues an action reserved for manager and above, by any means
- **THEN** the mutation throws
- **AND** the board state is unchanged

#### Scenario: Optimistic then reconciled
- **WHEN** a waiter advances an order
- **THEN** the row moves lane immediately
- **AND** the live query confirms or reverts it within one second

### Requirement: Filters narrow, never hide silently
The system SHALL provide filters by order type, by lifecycle state, and by the acting user,
and SHALL state on screen whenever a filter is active and how many orders it is excluding.

#### Scenario: Active filter is announced
- **WHEN** a manager filters to `delivery`
- **THEN** the view states the filter and the count of orders not shown

#### Scenario: Filters do not persist across sessions
- **WHEN** a user reloads the command center
- **THEN** no filter is active

### Requirement: The day strip
The system SHALL render a summary strip derived from the same query as the board: orders
open, orders overdue, orders due within the next hour, money settled today, money
outstanding today.

#### Scenario: Strip and board never disagree
- **WHEN** an order is settled from a row
- **THEN** the settled and outstanding figures update from the same data in the same tick

### Requirement: The board is built on platform and framework primitives
The system SHALL implement the command center with Svelte 5 runes over a live Convex query
and platform elements for overlays. Board actions are role-gated Convex mutations with an
optimistic override that reconciles against the live query. Any runtime dependency added
here SHALL be recorded in `docs/DECISIONS.md` naming the native capability it beat.

#### Scenario: No new dependency without a record
- **WHEN** the change is reviewed
- **THEN** every runtime dependency it introduced has an entry in `docs/DECISIONS.md`
