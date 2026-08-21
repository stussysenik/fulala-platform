# Table Management

A sortable, filterable list of every table grouped by floor, with inline lifecycle actions
wired to the existing `tables` mutations and role-gated server-side. The existing QR card grid
and floor-plan canvas are preserved behind a toggle.

## Requirements

### Requirement: A sortable, filterable list of every table grouped by floor
The seating page SHALL render, behind a `view: 'list' | 'qr' | 'plan'` toggle, a list view of
every table showing label, floor, capacity, shape, status (colour badge), QR state (active
version and scan count, or none), an open-session indicator, and inline actions. The list
SHALL be sortable by any column and filterable by floor, and SHALL group tables by floor
ordered by `level`.

#### Scenario: List shows every table grouped by floor
- **WHEN** a manager opens the seating page
- **THEN** the list view (the default) shows every table, sectioned by floor in `level`
  order (garden → upper floors)
- **AND** each row states its label, floor, capacity, shape, status badge, QR state, and
  open-session indicator

#### Scenario: Sorting reorders the rows
- **WHEN** a user clicks a column header (e.g. capacity)
- **THEN** the list sorts by that column, toggling ascending/descending on repeated clicks
- **AND** the default sort is floor `level` then label

#### Scenario: Floor filter narrows the list
- **WHEN** a user selects a floor in the floor filter
- **THEN** only that floor's tables are shown
- **AND** choosing "All" restores every floor in order

#### Scenario: Colour is not the only status signal
- **WHEN** the list is viewed with colour perception limited
- **THEN** table status remains readable from the badge text, not only its colour

### Requirement: Per-floor hierarchy is explicit
The list SHALL surface each floor's structure: floors ordered by `level`, each with a table
count and an aggregate status, and tables grouped/sectioned under their floor so the room's
layout is readable at a glance.

#### Scenario: Floor sections are ordered by level
- **WHEN** the list renders all floors
- **THEN** sections appear in `level` order, each headed with the floor name and table count

### Requirement: Inline table lifecycle actions through existing mutations
The list SHALL let a user act on a table from its row, wired to existing server mutations:
create, edit (label/capacity/shape/status), delete, and QR generate/rotate/deactivate.
Create/edit/delete and QR actions require `MANAGER_PLUS`; `setTableStatus` requires
`WAITER_PLUS`. The server `requireRole` is the authority; the UI reflects tiers but never
enforces them.

#### Scenario: Manager creates a table
- **WHEN** a manager submits the inline "Add table" form (floor, label, capacity, shape defaults)
- **THEN** `tables.createTable` is called and the new row appears in the list immediately

#### Scenario: Manager edits a table inline
- **WHEN** a manager edits a row's label, capacity, shape, or status and saves
- **THEN** `tables.updateTable` patches the row and the list reflects the change

#### Scenario: Delete is refused when an active QR or session is attached
- **WHEN** a manager deletes a table that has an active QR code or an open session
- **THEN** `tables.deleteTable` refuses server-side and the refusal is surfaced as a toast
- **AND** no client-side delete occurs

#### Scenario: Waiter can change status but not delete
- **WHEN** a waiter views the list
- **THEN** status change is available but create/edit/delete/QR actions are not
- **AND** the server would refuse any mutation the UI does not show

### Requirement: The QR card grid and floor-plan canvas are preserved
The existing `qr` view (printable per-table QR cards) and `plan` view (`FloorPlanEditor`
drag/resize/rotate) SHALL remain intact behind the toggle. Adding the `list` view changes no
existing behaviour.

#### Scenario: Toggling to qr/plan works unchanged
- **WHEN** a user switches the view to `qr` or `plan`
- **THEN** the QR card grid or floor-plan editor renders exactly as before
- **AND** switching back to `list` shows the updated list (shared Convex reactivity)

### Requirement: New strings are trilingual
All new list-view strings (column headers, floor filter, inline action labels, empty states)
SHALL be present in Czech, English, and Chinese, symmetric with the existing `adminOps.ts`
convention.

#### Scenario: Every new key has all three languages
- **WHEN** the list view renders a string the QR/plan views do not use
- **THEN** a translation exists for cs, en, and zh
