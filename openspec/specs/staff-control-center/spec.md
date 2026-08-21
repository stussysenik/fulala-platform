# Staff Control Center

One authenticated dashboard showing all tables, all active QR codes, and a unified live order
board fed by every order source, plus manual staff order entry and a live customer-facing
order status view.

## Requirements

### Requirement: Centralized real-time table and QR dashboard
The system SHALL provide one authenticated dashboard showing all tables and all active QR
codes with their live state, sourced from the unified backend.

#### Scenario: Tables and active codes in one view
- **WHEN** a staff member opens the control center
- **THEN** they see every table with its status and bound QR code, and every active code with
  recent scan activity
- **AND** updates appear in real time without manual refresh

#### Scenario: Provision from the dashboard
- **WHEN** a manager provisions, rotates, or deactivates a code from the dashboard
- **THEN** the change is reflected immediately in the same view
- **AND** the action respects role permissions

### Requirement: Unified live order board (KDS)
The system SHALL present one order board fed by every order source (QR, online, staff)
showing orders by lifecycle state with aging cues.

#### Scenario: All sources on one board
- **WHEN** orders arrive from dine-in QR, order-ahead, and staff entry
- **THEN** they all appear on the single board grouped by state
- **AND** each card shows table/source, items, and time-since-submission aging

#### Scenario: Advance order state from the board
- **WHEN** a staff member advances an order (e.g. `preparing → ready`)
- **THEN** the transition is applied via the shared state machine
- **AND** the customer's order-status view updates live

### Requirement: Manual staff order entry
The system SHALL allow authenticated staff to create and submit orders on behalf of guests
through the same canonical order model.

#### Scenario: Staff-entered order
- **WHEN** a staff member creates an order at the counter
- **THEN** it is recorded with `source = staff` and flows through the identical lifecycle
- **AND** it appears on the same board as guest-originated orders

### Requirement: Customer-facing order status
The system SHALL give guests a live view of their order's progress after submission.

#### Scenario: Live status to guest
- **WHEN** a guest's order changes state on the board
- **THEN** the guest's status view updates in real time
- **AND** it reflects paid/unpaid settlement state
