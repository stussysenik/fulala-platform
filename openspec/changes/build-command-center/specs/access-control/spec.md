## MODIFIED Requirements

### Requirement: Role-scoped staff surfaces
The system SHALL scope the command center by role: `kitchen` is redirected to the board and
cannot reach the command center; `waiter` sees the command center with service actions only;
`manager` and `owner` see it in full, including money and cancellation. Scoping SHALL be
enforced in the Convex mutation, with the route guard as a convenience only.

#### Scenario: Kitchen stays on the board
- **WHEN** a `kitchen` user navigates to `/admin`
- **THEN** they are redirected to `/admin/board`

#### Scenario: Waiter cannot cancel
- **WHEN** a `waiter` issues a cancellation
- **THEN** the mutation throws
- **AND** the order is unchanged

#### Scenario: Guard removal does not grant access
- **WHEN** the client route guard is bypassed
- **THEN** every mutating call still fails on the server for an insufficient role
