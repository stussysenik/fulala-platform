# QR Provisioning

Centralized generation, binding, rotation, and deactivation of table QR codes, each resolving
to an ordering entry point for a specific table, with scan tracking and a table-scoped
session security model.

## Requirements

### Requirement: Centralized QR provisioning
The system SHALL allow authorized staff to generate, bind, rotate, and deactivate table QR
codes from one place, with each code resolving to an ordering entry point for a specific
table.

#### Scenario: Generate and bind to table
- **WHEN** a manager provisions a QR code for a table
- **THEN** a unique code and resolvable URL are created and bound to that table
- **AND** the code appears in the central dashboard as active

#### Scenario: Bulk provisioning
- **WHEN** a manager requests QR generation for all tables lacking a code
- **THEN** one active code is created and bound per such table
- **AND** existing codes are left unchanged

### Requirement: QR rotation and deactivation
The system SHALL support rotating a table's QR code (issuing a new code, invalidating the
old) and deactivating a code without deleting its scan history.

#### Scenario: Rotate invalidates old code
- **WHEN** a code is rotated for a table
- **THEN** scans of the previous code no longer open an ordering session
- **AND** the table's current code is the newly issued one

#### Scenario: Deactivate blocks ordering
- **WHEN** a code is deactivated
- **THEN** scanning it does not start an ordering session
- **AND** its historical scan count is retained

### Requirement: Scan tracking and live visibility
The system SHALL record scan counts and last-scan times per code and expose active codes and
recent scan activity in real time to the dashboard.

#### Scenario: Scan recorded
- **WHEN** a guest scans an active table QR code
- **THEN** the code's scan count increments and last-scan time updates
- **AND** the dashboard reflects the activity without a manual refresh

### Requirement: Table-session security model
The system SHALL bind a scan to a table-scoped ordering session so that a guest cannot place
orders against another table's tab.

#### Scenario: Scan opens table-scoped session
- **WHEN** a guest scans table 4's active code
- **THEN** their ordering session is scoped to table 4
- **AND** items they add are attributed only to table 4's active order

#### Scenario: Inactive or rotated code cannot order
- **WHEN** a guest presents a deactivated or superseded code
- **THEN** no ordering session is created
- **AND** the guest is shown that the code is not currently valid
