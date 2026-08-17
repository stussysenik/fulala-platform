## ADDED Requirements

### Requirement: The floor plan editor is the canonical writer
The system SHALL store floor plans and tables as editable records, and the editor at
`/admin/floor-plan` is the primary way they are created and modified. The seed script
SHALL write a default layout only when no floors exist and SHALL NOT overwrite an
editor-saved layout.

#### Scenario: First run seeds a default layout
- **WHEN** the app starts and the `floorPlans` table is empty
- **THEN** `seedSeating` writes the two default floors with their tables
- **AND** a subsequent start does not duplicate them

#### Scenario: Editor save is never clobbered by the seed
- **WHEN** a manager has edited and saved a floor plan, and the app restarts
- **THEN** `seedSeeding` detects existing floors and writes nothing
- **AND** the manager's layout is unchanged

#### Scenario: Empty layout is representable
- **WHEN** a venue has no floors saved
- **THEN** the editor opens to an empty canvas with an "add floor" action
- **AND** it does not crash rendering missing data

### Requirement: Tables are placed, shaped, and sized on a canvas
A manager MAY create a table at a position on a floor, choose a shape (rectangle, oval,
square), set its dimensions, set its capacity (seats), and give it a label. The system
SHALL persist `{ floorId, x, y, width, height, shape, seats, label }`.

#### Scenario: Create and position a table
- **WHEN** a manager adds a table to a floor and drags it to (120, 80)
- **THEN** the table is stored with that position and the canvas reflects it on reload

#### Scenario: Capacity is a positive integer
- **WHEN** a manager sets seats to 0 or a negative number
- **THEN** the editor rejects the input at the boundary and does not persist

#### Scenario: Shape changes geometry only
- **WHEN** a manager changes a table's shape from rectangle to oval
- **THEN** only the shape field changes; position, capacity, and label are untouched

### Requirement: Editing operations are undoable within a session
The editor SHALL keep an in-memory history of layout operations and support undo/redo. The
history is session-scoped — it is not persisted, and a page reload starts a fresh history.

#### Scenario: Undo reverts the last operation
- **WHEN** a manager adds three tables and triggers undo
- **THEN** the most recently added table is removed from the working layout
- **AND** redo restores it

### Requirement: The saved layout drives the seating view and QR binding
The data the editor writes is the same data the command center seating view and the QR
code binding read. There is one `tables` table; the editor and the operational views do not
diverge.

#### Scenario: A table placed in the editor appears on the seating view
- **WHEN** a manager places "Patio 1" at (200, 40) and saves
- **THEN** the command center seating view shows "Patio 1" at that position on the patio
  floor, without a redeploy

### Requirement: Floor plan stores white-label tokens
A floor plan MAY carry a venue name, a floor label, and color tokens. These are stored as
data, not hardcoded, so the surface can be re-skinned without a code change.

#### Scenario: Venue name renders on the guest tracker
- **WHEN** the floor plan's venue name is "Fulala Vinohradská"
- **THEN** the guest order tracker header shows "Fulala Vinohradská"
- **AND** changing it in the editor changes it on the tracker without a redeploy

## MODIFIED Requirements

### Requirement: Tables carry a stable identity for QR binding
Each table SHALL have an immutable `id` assigned at creation. The QR code binding
(`activeQrCodeId` on the table, `tableId` on the code) uses this id. Deleting a table from
the editor SHALL not delete its historical QR bindings; the table record is soft-removed
from the layout, not hard-deleted.

#### Scenario: Table removed from layout retains order history
- **WHEN** a manager deletes a table that has prior dine-in orders
- **THEN** the table disappears from the canvas and the seating view
- **AND** past orders that reference `tableId` still resolve for history display
