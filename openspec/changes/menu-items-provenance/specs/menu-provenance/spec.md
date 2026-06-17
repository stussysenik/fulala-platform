## ADDED Requirements

### Requirement: Append-only menu item provenance
The system SHALL record every change to a menu item as an immutable revision on
the canonical backend, such that the full edit history is replayable and no
revision is ever mutated or deleted.

#### Scenario: A create seeds the history
- **WHEN** a menu item is created via `menuAdmin.createMenuItem`
- **THEN** a `menuItemRevisions` row is written with `revision: 1`, `changeType: 'created'`, and a full snapshot of the item's content fields

#### Scenario: An edit records what changed
- **WHEN** `menuAdmin.updateMenuItem` patches an item
- **THEN** a new revision is appended with the next monotonic `revision` number, `changeType: 'updated'`, the complete post-edit snapshot, and `changedFields` listing exactly the keys whose value differs from the previous revision

#### Scenario: Availability toggle is recorded
- **WHEN** `menuAdmin.toggleAvailability` flips an item
- **THEN** a revision is appended with a note ("Marked available" / "Marked unavailable")

#### Scenario: A delete preserves history
- **WHEN** `menuAdmin.deleteMenuItem` removes an item
- **THEN** a final `deleted` revision capturing the last-known snapshot is written BEFORE the item row is deleted, so the item's history survives

### Requirement: Time-travel and restore
The system SHALL let an operator inspect any past revision (text, price, image)
and restore the item to it, where restoring is itself recorded as a new
revision (never a history rewrite).

#### Scenario: View a past version faithfully
- **WHEN** the History drawer loads via `provenance.getItemHistory`
- **THEN** each revision includes its snapshot AND a resolved `imageUrl` so the version renders exactly as it looked

#### Scenario: Restore re-applies and logs
- **WHEN** `menuAdmin.restoreMenuItem` is called for a past `revision`
- **THEN** the live item is patched back to that snapshot's fields
- **AND** a new revision with `changeType: 'restored'` and `restoredFrom: <revision>` is appended
- **AND** the most recent revision is not offered a Restore button (it is already current)

### Requirement: Management surface on menu.fulala.cz
The system SHALL provide a `/menu-items` surface (web-menu) that lists every
item grouped by category with live thumbnails and supports managing item state.

#### Scenario: Show all items first
- **WHEN** an operator opens `/menu-items`
- **THEN** all categories and items render from `menu.getFullMenu` with thumbnails, names (CZ/EN/中文), price in Kč, and a draft marker for items missing required fields

#### Scenario: Manage state
- **WHEN** the operator toggles availability, edits text/price, or adds an item
- **THEN** the change is written through `menuAdmin` (and therefore recorded in provenance) and the list updates live

#### Scenario: Unfinished parts are flagged
- **WHEN** a sub-feature is not yet fully wired (image upload, options editing)
- **THEN** it is shown behind a `WipBadge` rather than hidden or presented as complete
