# Canvas Edit History

In-session undo/redo for every edit gesture, coalesced into sensible steps and isolated from
shared menu data, plus a persisted, restorable, append-only version history recorded at each
publish.

## Requirements

### Requirement: In-session undo and redo for every editable
The editor SHALL maintain an in-session history of document changes so that any local edit
can be undone and redone.

#### Scenario: Undo a property change
- **WHEN** a user changes a node property and then triggers undo (`⌘Z` / `Ctrl+Z`)
- **THEN** the document returns to its state before that change
- **AND** the rendered design reflects the reverted state

#### Scenario: Redo a reverted change
- **WHEN** a user undoes a change and then triggers redo (`⌘⇧Z` / `Ctrl+Y`)
- **THEN** the change is reapplied
- **AND** the document matches its state before the undo

#### Scenario: Undo covers all editable kinds
- **WHEN** a user adds, deletes, moves, resizes, reorders, or re-styles a node
- **THEN** each of those operations is individually undoable and redoable

#### Scenario: Editing after undo discards the redo branch
- **WHEN** a user undoes one or more changes and then makes a new change
- **THEN** the previously redoable changes are discarded
- **AND** redo is unavailable until a new undo occurs

### Requirement: History coalesces continuous edits
The editor SHALL group a continuous edit gesture into a single undo step so that undo does
not replay every intermediate value.

#### Scenario: A drag is one undo step
- **WHEN** a user drags a node across the canvas in one continuous gesture
- **THEN** a single undo returns the node to its position before the drag

#### Scenario: A burst of typing is one undo step
- **WHEN** a user types a run of characters into a text field without pausing
- **THEN** a single undo removes that run rather than one character at a time

### Requirement: Undo does not silently change shared menu data
The in-session undo/redo stack SHALL operate only on the current design document and SHALL
NOT revert shared menu-item edits.

#### Scenario: Shared edit is excluded from doc undo
- **WHEN** a user confirms a shared dish-title change and then triggers undo
- **THEN** the undo affects only the design document
- **AND** the shared menu item retains its changed title

### Requirement: Persisted, restorable version history
The system SHALL store an append-only version each time a canvas design is published, and
SHALL allow restoring any prior version without rewriting history.

#### Scenario: Publishing records a version
- **WHEN** a canvas design is published
- **THEN** an immutable version row is appended for that design with a dense, per-design
  version number and a publish timestamp

#### Scenario: Browse versions
- **WHEN** a user opens the version history for a design
- **THEN** all prior published versions are listed newest-first
- **AND** each can be previewed through the same locked page the screens use

#### Scenario: Restore an old version
- **WHEN** a user restores a prior version
- **THEN** that version's document becomes the current draft and published state
- **AND** a new version is appended recording the restore
- **AND** earlier version rows are left unchanged

#### Scenario: Versions are visible in the states archive
- **WHEN** a user opens the states/timeline archive
- **THEN** canvas design versions are browsable alongside the existing snapshots and
  section-config versions
