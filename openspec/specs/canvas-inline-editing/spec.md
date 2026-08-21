# Canvas Inline Editing

In-place editing of any element on a canvas design, with an explicit shared-versus-local
scope so an edit that touches shared menu data is confirmed and propagated, while a local
edit stays in the one design document.

## Requirements

### Requirement: Edit any selected element in place
The editor SHALL let a user select any node and edit its editable properties from the
inspector, including a clear path to change a dish's title.

#### Scenario: Change a heading's text
- **WHEN** a user selects a text node and edits its text field
- **THEN** the rendered design updates live to show the new text
- **AND** the change is captured in the document's edit history

#### Scenario: Change a bound dish's title
- **WHEN** a user selects a dish card bound to a menu item
- **THEN** the inspector exposes the item's title as an editable field
- **AND** editing it updates the dish shown in the design

### Requirement: Explicit shared-versus-local edit scope
The editor SHALL distinguish edits that change shared menu data (read by every screen and
the public menu) from edits that change only the current design, and SHALL make the scope
of each field visible at the point of editing.

#### Scenario: Local edit stays in the design
- **WHEN** a user edits a local-scope field (e.g. a heading, a banner, a shape)
- **THEN** only the current `CanvasDoc` is mutated
- **AND** no menu item or other screen is affected

#### Scenario: Shared field is visibly marked
- **WHEN** the inspector renders a field whose scope is shared (e.g. a bound dish's title or price)
- **THEN** that field is displayed in a distinct block labelled as affecting every screen
  and the public menu

#### Scenario: Shared edit requires confirmation
- **WHEN** a user changes a shared-scope field
- **THEN** the editor requests an explicit confirmation before writing
- **AND** on confirm the change is persisted to the shared menu item via the menu update mutation
- **AND** on cancel no write occurs and the field reverts to its stored value

#### Scenario: Shared edit propagates everywhere
- **WHEN** a shared dish title is changed and confirmed
- **THEN** the new title is read by every screen that binds that item and by the public menu
- **AND** the shared item's modification metadata is updated by the existing mutation
