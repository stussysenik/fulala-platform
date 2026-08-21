# Order Types

The four ways an order enters the system. An order type is *how an order enters*; it is
independent of *how it is paid* (the tender). Every order declares one type at creation,
immutable thereafter; the type decides which fields are required and which lifecycle states
the order may skip. It never creates a second lifecycle.

## Requirements

### Requirement: Every order declares its type
The system SHALL store an `orderType` of `dine_in | preorder | delivery | retail` on every
order, set at creation and immutable thereafter. `orderType` determines which fields are
required and which lifecycle states may be skipped; it SHALL NOT create a second lifecycle.

#### Scenario: QR order at a table
- **WHEN** a guest creates an order from `/t/[table]`
- **THEN** the order is stored with `orderType: "dine_in"` and the scanned `tableId`

#### Scenario: Type cannot be changed after creation
- **WHEN** a mutation attempts to change `orderType` on an existing order
- **THEN** the mutation throws
- **AND** the order is unchanged

#### Scenario: Existing orders backfill
- **WHEN** the migration runs over orders created before this change
- **THEN** each is set to `orderType: "dine_in"`, `fulfilment: "eat_in"`, `dueAt: createdAt`
- **AND** no other field is modified

### Requirement: Required fields per order type
The system SHALL reject an order whose type-required fields are absent, at the mutation
boundary, before any price is computed.

| `orderType` | Required |
|---|---|
| `dine_in` | `tableId` |
| `preorder` | `dueAt`, contact name, contact phone |
| `delivery` | `dueAt`, address, contact name, contact phone |
| `retail` | `dueAt` (collection time), contact name |

#### Scenario: Preorder without a time
- **WHEN** an order is created with `orderType: "preorder"` and no `dueAt`
- **THEN** the mutation throws with a message naming the missing field
- **AND** no order document is written

#### Scenario: Dine-in without a table
- **WHEN** an order is created with `orderType: "dine_in"` and no `tableId`
- **THEN** the mutation throws
- **AND** no order document is written

### Requirement: Fulfilment flag
The system SHALL store `fulfilment: eat_in | takeaway` on every order. `delivery` is always
`takeaway`; `retail` is always `takeaway`; `dine_in` and `preorder` MAY be either.

#### Scenario: Preorder collected at the counter
- **WHEN** a guest places a preorder and chooses collection
- **THEN** the order carries `fulfilment: "takeaway"`
- **AND** the order still walks the same lifecycle as an eat-in preorder

### Requirement: Explicit due time
The system SHALL store a `dueAt` timestamp on every order, meaning the moment the food or
goods must be ready for the guest.

- `dine_in` — `dueAt` equals the submit time.
- `preorder` — `dueAt` is the slot the guest chose.
- `delivery` — `dueAt` is the slot the guest chose minus the configured travel allowance.
- `retail` — `dueAt` is the collection time.

#### Scenario: Kitchen holds a not-yet-due order
- **WHEN** a preorder for 18:30 is submitted at 11:00
- **THEN** the order is accepted and appears in the command center as scheduled
- **AND** the KDS does not show it in the active prep queue until its configured lead time

#### Scenario: Board orders by due time
- **WHEN** the command center lists open orders
- **THEN** they are sorted ascending by `dueAt`, not by creation time

### Requirement: Capacity is asserted before an order is accepted
The system SHALL run a server-side capacity assertion for the order's type before writing
the order, and SHALL reject with a reason the guest can read in their own language.

#### Scenario: 86'd item refused at submit
- **WHEN** a guest submits an order containing an item marked unavailable
- **THEN** the mutation throws with the item named
- **AND** the guest surface shows which line is unavailable rather than a generic error

#### Scenario: Capacity assertion is server-side only
- **WHEN** a client submits an order it believes is within capacity
- **THEN** the server re-checks capacity from its own state
- **AND** a client-side belief never substitutes for the server's answer
