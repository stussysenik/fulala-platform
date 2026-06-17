## ADDED Requirements

### Requirement: Table-session lifecycle on the canonical backend
The system SHALL implement a table-scoped ordering session on the canonical backend, driven by the `@fulala/domain` table-session machine (`idle → active → closed`), so that every dine-in order is attributed to exactly one table's active session.

#### Scenario: Scan opens an active session
- **WHEN** a guest scans an active table QR code
- **THEN** the bound table's session transitions to (or already is) `active`
- **AND** the returned session is scoped to that table

#### Scenario: Re-scan is idempotent
- **WHEN** the same active code is scanned again while the table's session is already `active`
- **THEN** the same session is returned (no second tab is opened)
- **AND** the session version is not duplicated

#### Scenario: Staff close a session
- **WHEN** an authorized staff member closes a table's session
- **THEN** the session transitions to `closed`
- **AND** subsequent scans open a fresh session rather than rejoining the closed one

### Requirement: Orders are bound to an active session
The system SHALL require dine-in order creation to reference an `active` table session, so an order cannot be placed without a valid, table-scoped session.

#### Scenario: Order requires an active session
- **WHEN** a dine-in order is created
- **THEN** it must reference an `active` session for a table
- **AND** its items are attributed only to that session's table

#### Scenario: No session, no order
- **WHEN** order creation is attempted against an `idle` or `closed` session, or with no session
- **THEN** the order is rejected
- **AND** no order or order items are written
