# Admin Sidebar

The admin sidebar is the primary navigation surface for staff — every backend capability
is reachable from it. Today its groups and items are hardcoded in `AdminSidebar.svelte`;
this spec makes their order configurable and per-item visibility togglable, persisted in
Convex so a custom order survives a refresh and is shared across all staff sessions.

## Requirements

### Requirement: Configurable nav-item order
The system SHALL allow an administrator to reorder both the nav groups and the items within
each group. The custom order SHALL be persisted in Convex and applied for every staff
session. When no custom order exists, the system SHALL fall back to the built-in default.

#### Scenario: Default order on first run
- **WHEN** no custom sidebar order has been saved yet
- **THEN** the sidebar renders the built-in default groups and items in their hardcoded order

#### Scenario: Custom order persists
- **WHEN** an administrator reorders items and saves
- **THEN** every staff session — including after a full page reload — renders the custom order

#### Scenario: Items can be reordered within a group
- **WHEN** an administrator drags or moves an item up/down within its group
- **THEN** the new position is reflected immediately in the live preview and persisted on save

#### Scenario: Groups can be reordered
- **WHEN** an administrator moves a group up/down relative to other groups
- **THEN** the new group order is reflected immediately and persisted on save

### Requirement: Per-item visibility toggle
The system SHALL allow an administrator to hide individual nav items without removing them.
Hidden items SHALL not render in the sidebar for any staff session. A hidden item CAN be
restored to visibility at any time.

#### Scenario: Hide an item
- **WHEN** an administrator toggles an item hidden
- **THEN** that item disappears from the sidebar for all staff sessions
- **AND** the item remains available to un-hide from the configuration surface

#### Scenario: Restore a hidden item
- **WHEN** an administrator toggles a previously-hidden item back to visible
- **THEN** the item reappears in its configured position in the sidebar

### Requirement: Configuration surface
The system SHALL provide a dedicated admin page at `/admin/appearance` where the sidebar
configuration is edited. The page SHALL show a live preview that mirrors the actual sidebar
as items are reordered or toggled. Changes SHALL be saved explicitly (not auto-saved) so an
administrator can cancel an editing session.

#### Scenario: Live preview tracks edits
- **WHEN** an administrator reorders an item in the configuration page
- **THEN** the live preview reorders to match before any save

#### Scenario: Cancel discards edits
- **WHEN** an administrator makes changes but navigates away or clicks cancel without saving
- **THEN** the previously-persisted order is unchanged

#### Scenario: Save persists edits
- **WHEN** an administrator clicks save
- **THEN** the new order and visibility are written to Convex
- **AND** the sidebar reflects the change immediately without a manual refresh

### Requirement: Role-gated access
The system SHALL restrict editing of the sidebar configuration to `owner` and `manager`
roles. Staff with `waiter` or `kitchen` roles SHALL see the configured sidebar but SHALL NOT
access the configuration page.

#### Scenario: Manager can configure
- **WHEN** a manager navigates to `/admin/appearance`
- **THEN** the configuration surface renders and edits are permitted

#### Scenario: Waiter cannot configure
- **WHEN** a waiter navigates to `/admin/appearance`
- **THEN** they are refused (redirect or forbidden state)

### Requirement: Reset to default
The system SHALL provide a "reset to default" action that clears any custom configuration and
restores the built-in default order and visibility.

#### Scenario: Reset clears custom config
- **WHEN** an administrator confirms reset to default
- **THEN** the persisted custom order is removed from Convex
- **AND** the sidebar reverts to the built-in default for all sessions
