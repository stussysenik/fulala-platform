## ADDED Requirements

### Requirement: Four-role principal model
The system SHALL recognize one anonymous principal (customer) and four authenticated
staff roles — `owner`, `manager`, `waiter`, `kitchen` — and SHALL treat the customer as a
session principal that requires no login.

#### Scenario: Customer needs no account
- **WHEN** a guest scans a table QR or opens the order page
- **THEN** an anonymous session principal is established from the QR token / session id
- **AND** the guest can browse the menu and place an order for their own session without authenticating

#### Scenario: Staff role is explicit
- **WHEN** a staff member authenticates
- **THEN** their session resolves to exactly one of `owner | manager | waiter | kitchen`
- **AND** legacy `staff` accounts are migrated to `waiter`

### Requirement: Server-side authorization on every mutation
The system SHALL enforce role authorization inside Convex functions, not only in the UI,
so that a forbidden operation is rejected even if called directly.

#### Scenario: Forbidden mutation rejected at the backend
- **WHEN** a caller without the required role invokes a guarded mutation (e.g. a `kitchen` user editing the menu, or an unauthenticated caller taking a payment)
- **THEN** the function rejects the call with an authorization error
- **AND** no data is written

#### Scenario: Guest order path stays open
- **WHEN** an unauthenticated customer submits an order for their own session
- **THEN** the order is accepted
- **AND** only staff/admin mutations require a role

### Requirement: Role-scoped admin routes
The system SHALL guard `/admin/*` routes by authentication and role.

#### Scenario: Unauthenticated admin access redirected
- **WHEN** an unauthenticated request hits any `/admin/*` route
- **THEN** it is redirected to the login route

#### Scenario: Kitchen restricted to the board
- **WHEN** a `kitchen` user navigates to a non-board admin route
- **THEN** they are redirected to `/admin/board`
- **AND** they cannot reach menu/table/QR/payment editors
