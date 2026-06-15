## ADDED Requirements

### Requirement: Single source of truth backend
The system SHALL provide one Convex backend (`packages/backend`) that is the canonical store for menu, orders, tables, QR codes, payments, and auth, consumed identically by every client.

#### Scenario: One backend for all clients
- **WHEN** any client (web-site, web-menu, or a future native app) reads or mutates commerce data
- **THEN** it does so against the single unified Convex deployment
- **AND** no commerce entity is duplicated across multiple backends

#### Scenario: Canonical order model
- **WHEN** the unified schema is defined
- **THEN** there is exactly one `orders` table, with line items stored in a dedicated `orderItems` table referencing the order
- **AND** each `orderItems` row snapshots menu-item name, unit price, validated option selections, and effective VAT rate so history survives later menu edits
- **AND** the canonical model supersedes both legacy `orders` (site) and `customerOrders` (menu) shapes

#### Scenario: Images via on-read signed URLs
- **WHEN** any client renders a menu image
- **THEN** the URL is resolved on read via Convex storage (signed), never persisted as a hardcoded deployment URL
- **AND** every stored blob has a queryable `media` registry row

### Requirement: Single-source VAT and pricing configuration
The system SHALL compute VAT and totals from one configurable source of truth, defaulting to 12% (CZ reduced rate for restaurant food and non-alcoholic drinks).

#### Scenario: VAT configured once
- **WHEN** an order total is computed on any surface
- **THEN** the VAT rate is read from the single backend config
- **AND** changing that config changes every surface's calculation consistently

#### Scenario: Legacy 21% corrected
- **WHEN** data is migrated from the site backend that used 21%
- **THEN** the canonical default rate is 12% unless an item carries its own rate
- **AND** no surface hardcodes a VAT rate

### Requirement: Money represented without rounding ambiguity
The system SHALL represent monetary amounts as integer minor units (haléř) using a branded `Cents` type at the domain boundary to prevent dollars/cents and float-rounding errors.

#### Scenario: Branded money crosses boundaries
- **WHEN** a price or total passes between domain, backend, and client
- **THEN** it is typed as integer minor units
- **AND** passing a raw `number` where `Cents` is required is a compile-time error

### Requirement: Headless API contract
The system SHALL expose its capabilities as Convex queries, mutations, and actions that are framework-agnostic, so any client speaking Convex's protocol can drive the full ordering lifecycle.

#### Scenario: Native-client readiness
- **WHEN** a non-web client authenticates and calls the documented Convex functions
- **THEN** it can browse the menu, create and submit an order, pay, and observe live status updates
- **AND** it requires no web-specific endpoint or server-rendered page

### Requirement: Authentication and roles
The system SHALL provide session-based authentication with roles (owner, manager, staff) gating all staff and admin operations.

#### Scenario: Staff operations require auth
- **WHEN** an unauthenticated caller invokes a staff/admin mutation
- **THEN** the call is rejected
- **AND** role checks distinguish owner/manager/staff privileges
