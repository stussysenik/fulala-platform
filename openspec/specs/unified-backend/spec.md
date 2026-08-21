# Unified Backend

One Convex backend that is the canonical store for menu, orders, tables, QR codes, payments,
and auth, consumed identically by every client. VAT and pricing come from one source of
truth, money is represented as integer minor units, the API is framework-agnostic, and past
states stay recoverable through platform-native layers.

This spec merges the backend requirements of `establish-unified-platform` and
`launch-four-role-ordering`; the two overlap on "one backend for all apps" and are reconciled
here, with the canonical `orders`/`orderItems` model and the single-commerce-admin outcome.

## Requirements

### Requirement: Single source of truth backend
The system SHALL provide one Convex backend (`packages/backend`) that is the canonical store
for menu, orders, tables, QR codes, payments, and auth, consumed identically by every client.

#### Scenario: One backend for all clients
- **WHEN** any client (web-site, web-menu, or a future native app) reads or mutates commerce
  data
- **THEN** it does so against the single unified Convex deployment
- **AND** no commerce entity is duplicated across multiple backends

#### Scenario: Canonical order model
- **WHEN** the unified schema is defined
- **THEN** there is exactly one `orders` table, with line items stored in a dedicated
  `orderItems` table referencing the order
- **AND** each `orderItems` row snapshots menu-item name, unit price, validated option
  selections, and effective VAT rate so history survives later menu edits
- **AND** the canonical model supersedes both legacy `orders` (site) and `customerOrders`
  (menu) shapes

#### Scenario: Images via on-read signed URLs
- **WHEN** any client renders a menu image
- **THEN** the URL is resolved on read via Convex storage (signed), never persisted as a
  hardcoded deployment URL
- **AND** every stored blob has a queryable `media` registry row

### Requirement: One commerce admin, no duplicate surfaces
The system SHALL keep commerce administration (orders, tables, QR, menu, categories,
displays) and guest ordering in `apps/web-menu` only; `apps/web-site` SHALL be reduced to
marketing + CMS.

#### Scenario: Duplicate web-site commerce surfaces retired
- **WHEN** the consolidation completes
- **THEN** web-site's commerce admin pages and its guest order route no longer exist
- **AND** those functions are performed in web-menu against canonical data

#### Scenario: web-site reads canonical data
- **WHEN** `apps/web-site` loads its marketing/CMS surfaces (gallery, story, media, reservations)
- **THEN** it reads from the canonical deployment
- **AND** it makes no calls to the retired `_site` deployment

### Requirement: Single-source VAT and pricing configuration
The system SHALL compute VAT and totals from one configurable source of truth, defaulting to
12% (CZ reduced rate for restaurant food and non-alcoholic drinks).

#### Scenario: VAT configured once
- **WHEN** an order total is computed on any surface
- **THEN** the VAT rate is read from the single backend config
- **AND** changing that config changes every surface's calculation consistently

#### Scenario: Legacy 21% corrected
- **WHEN** data is migrated from the site backend that used 21%
- **THEN** the canonical default rate is 12% unless an item carries its own rate
- **AND** no surface hardcodes a VAT rate

### Requirement: Money represented without rounding ambiguity
The system SHALL represent monetary amounts as integer minor units (haléř) using a branded
`Cents` type at the domain boundary to prevent dollars/cents and float-rounding errors.

#### Scenario: Branded money crosses boundaries
- **WHEN** a price or total passes between domain, backend, and client
- **THEN** it is typed as integer minor units
- **AND** passing a raw `number` where `Cents` is required is a compile-time error

### Requirement: Headless API contract
The system SHALL expose its capabilities as Convex queries, mutations, and actions that are
framework-agnostic, so any client speaking Convex's protocol can drive the full ordering
lifecycle.

#### Scenario: Native-client readiness
- **WHEN** a non-web client authenticates and calls the documented Convex functions
- **THEN** it can browse the menu, create and submit an order, pay, and observe live status
  updates
- **AND** it requires no web-specific endpoint or server-rendered page

### Requirement: Authentication and roles
The system SHALL provide session-based authentication with roles (owner, manager, waiter,
kitchen) gating all staff and admin operations.

#### Scenario: Staff operations require auth
- **WHEN** an unauthenticated caller invokes a staff/admin mutation
- **THEN** the call is rejected
- **AND** role checks distinguish owner/manager/waiter/kitchen privileges

### Requirement: Past states stay recoverable
The system SHALL preserve recoverable historical states without a bespoke versioning system,
relying on platform-native layers.

#### Scenario: Prior deployment still reachable
- **WHEN** a new version is deployed
- **THEN** a prior commit's Vercel preview URL still renders its frozen state
- **AND** the old `_site` deployment remains intact as a snapshot until cutover is verified

#### Scenario: In-app version history preserved
- **WHEN** a display template or order changes
- **THEN** its history remains queryable via `displayVersions` / `orderLedger`
- **AND** a prior published display version can be restored
