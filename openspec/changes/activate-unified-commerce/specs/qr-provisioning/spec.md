## ADDED Requirements

### Requirement: QR provisioning functions on the canonical backend
The system SHALL provide QR provisioning operations (generate, bulk-generate, list, get-by-code, get-by-table, deactivate, rotate, remove, stats) on the **canonical** backend, so the admin surface operates against the unified source of truth rather than a transitional app-local deployment.

#### Scenario: Admin operations resolve on the canonical backend
- **WHEN** the admin QR page invokes generate, bulk-generate, rotate, deactivate, or stats
- **THEN** the corresponding canonical-backend function executes and updates the `qrCodes` table
- **AND** no call resolves to a transitional app-local deployment

#### Scenario: Bulk provisioning skips already-coded tables
- **WHEN** a manager requests QR generation for all tables lacking a code
- **THEN** one active code is created and bound per such table
- **AND** tables that already have a code are left unchanged

### Requirement: Rotation preserves scan history
The system SHALL, on rotating a table's QR code, issue a new code and invalidate the old one while **retaining** the historical scan count and recording the rotation time.

#### Scenario: Rotate retains scan count
- **WHEN** a code with a non-zero scan count is rotated
- **THEN** the table's current code is the newly issued one
- **AND** the historical scan count is carried forward, not reset to zero
- **AND** a rotation timestamp is recorded

#### Scenario: Old code refuses ordering after rotation
- **WHEN** a guest presents a superseded (rotated-away) code
- **THEN** no ordering session is opened
- **AND** the guest is shown that the code is not currently valid

### Requirement: Scan validation gates the session
The system SHALL validate a scanned code is active before opening an ordering session, integrating with the table-session lifecycle so deactivated or rotated codes cannot start ordering.

#### Scenario: Active scan increments and opens
- **WHEN** a guest scans an active code
- **THEN** the code's scan count increments and its last-scan time updates
- **AND** an active table-scoped session is opened or rejoined

#### Scenario: Deactivated scan is refused
- **WHEN** a guest scans a deactivated code
- **THEN** the scan count is retained but no session is opened
- **AND** the guest is shown that the code is not currently valid
