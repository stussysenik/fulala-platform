# Floor Plan Editor

A per-floor canvas on the seating page where tables are rendered at their real shape,
position, and rotation, and can be dragged, resized, rotated, and edited — all persisting
through the existing `tables` mutations with no backend changes.

## Requirements

### Requirement: Staff can lay out tables on a per-floor canvas
The system SHALL provide a floor-plan editor on the seating page, behind a toggle that
preserves the existing QR card grid, where each floor is rendered as a stage and tables are
rendered as their real shape at their stored position and rotation.

#### Scenario: Editor mounts per floor
- **WHEN** a manager switches the seating view to "Floor plan"
- **THEN** each floor is shown as a stage sized to `floor.width × height`, with its tables
  rendered at their stored `position {x,y,width,height}` and `rotation`, drawn as their stored
  `shape` (round/square/rectangle)

#### Scenario: Seeded tables appear in plan view
- **WHEN** floors/tables have been seeded (so `position` is populated by `tables.ts:gridPosition`)
- **THEN** the plan view shows every table at its seeded position, not an empty stage

#### Scenario: QR grid is preserved
- **WHEN** the view is toggled back to "QR"
- **THEN** the existing per-table QR card grid (with generate/rotate/deactivate and print) is
  shown, unchanged

### Requirement: Tables can be moved by dragging
A table on the canvas SHALL be draggable via pointer-events; its new position SHALL be
clamped to the floor bounds and persisted on release.

#### Scenario: Drag repositions a table
- **WHEN** a user presses pointer-down on a table, moves, and releases inside the floor bounds
- **THEN** `tables.updateTable` is called once on release with the new `position`, and the
  table renders at the new spot

#### Scenario: Drag is clamped to the floor
- **WHEN** a user drags a table so it would cross a floor edge
- **THEN** the table's position is clamped so it stays fully within the floor bounds; it never
  paints outside the stage

#### Scenario: No dependency on a drag library
- **WHEN** the editor handles pointer interaction
- **THEN** it uses Svelte pointer-events only; no new runtime drag dependency is added

### Requirement: Tables can be resized and rotated
Each table SHALL expose resize (corner) handles and a rotation handle; changes persist via
`updateTable` on release.

#### Scenario: Resize changes dimensions
- **WHEN** a user drags a corner handle
- **THEN** the table's `position.width`/`height` change (to a minimum size) and are persisted
  on release

#### Scenario: Rotation handle spins a table
- **WHEN** a user drags the rotation handle
- **THEN** the table's `position.rotation` changes and is persisted on release

### Requirement: Table properties can be edited and tables added/removed
A selected table SHALL expose a panel to edit `label`, `capacity`, and `shape`; new tables can
be added and existing ones deleted.

#### Scenario: Edit label/capacity/shape
- **WHEN** a table is selected and the user edits its label, capacity, or shape in the panel
- **THEN** `tables.updateTable` persists the change and the canvas reflects it

#### Scenario: Add a table to a floor
- **WHEN** the user clicks "Add table" on a floor
- **THEN** a new `tables` row is created on that floor at a default position and shape, and
  appears on the canvas

#### Scenario: Delete a table
- **WHEN** the user deletes a table that has no active orders/session
- **THEN** the table is removed from the canvas. (Tables with an active `qrCodes` or active
  `tableSession` SHOULD warn before deletion.)

### Requirement: Changes feed the existing ordering surfaces
Positions set in the editor SHALL be the same `tables.position` the rest of the system
already reads; no other surface needs to change.

#### Scenario: No backend changes
- **WHEN** the editor is built
- **THEN** it uses only the existing `tables.listTables`, `tables.listFloors`, and
  `tables.updateTable` functions; no new schema, mutation, or index is required
