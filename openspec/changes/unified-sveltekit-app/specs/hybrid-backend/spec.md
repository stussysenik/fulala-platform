## Purpose

A two-surface backend: Drizzle + Turso behind a local API server for development (fearless, isolated, shareable, zero Convex free-tier burn), and a single Convex deployment for production. Amends decision D24 — Turso replaces SQLite as the dev store. No transpiler; production models are hand-ported.

## ADDED Requirements

### Requirement: Drizzle + Turso is the dev backend
The local dev backend SHALL consist of:
- `packages/local-db`: Drizzle ORM talking to Turso via the `@libsql/client` driver (replacing `better-sqlite3`). The Drizzle schema is the single source of truth for table shape.
- `packages/local-api`: a Hono HTTP server that exposes the Convex function surface as REST endpoints, backed by the Drizzle + Turso `local-db`.

The dev backend SHALL NOT require a Convex deployment, an internet connection to Convex, or Convex free-tier quota.

#### Scenario: Dev runs without Convex
- **WHEN** `LOCAL_API_URL` is set and Turso credentials (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`) are present
- **THEN** the app SHALL serve menu, orders, board, seating, reservations, and ledger from the local API with no Convex calls.

#### Scenario: Turso is the store
- **WHEN** `local-db` connects in dev mode
- **THEN** it SHALL use `@libsql/client` pointing at the Turso database URL, not a local SQLite file.

### Requirement: Convex is the only production backend
In production, ALL data operations SHALL go to a single Convex deployment. There SHALL be no Turno or Drizzle path in production. A guest never hits Drizzle.

#### Scenario: Production talks to Convex
- **WHEN** the app is deployed with `PUBLIC_CONVEX_URL` set
- **THEN** every data operation SHALL use Convex HTTP/WebSocket; the local API SHALL NOT be reachable or called.

#### Scenario: One Convex deployment
- **WHEN** the unified app is live
- **THEN** exactly one Convex deployment SHALL back both domains; the second legacy Convex deployment SHALL be retired.

### Requirement: One Convex deployment for both domains
Both `menu.fulala.cz` and `fulala.cz` SHALL point `PUBLIC_CONVEX_URL` at the same Convex deployment. The current split (`cheery-setter-27` for menu, `fleet-corgi-5` for site) SHALL be consolidated to a single deployment.

#### Scenario: Shared backend state
- **WHEN** a guest orders on `menu.fulala.cz` and a staff member views the board on `fulala.cz`
- **THEN** both SHALL read and write the same Convex data, seeing consistent live state.

### Requirement: No transpiler between Drizzle and Convex
Data features SHALL be prototyped against Turso (via Drizzle) first, then the Convex production equivalents SHALL be written by hand in Convex's document model. There SHALL be no code generator or transpiler between the two.

#### Scenario: Schema prototyped on Turso first
- **WHEN** a new data model is needed
- **THEN** it SHALL be defined in the Drizzle schema, pushed to Turso, and validated there before any Convex schema or function is written.

#### Scenario: Convex is hand-written
- **WHEN** the Turso prototype is validated
- **THEN** the production Convex `schema.ts` and functions SHALL be authored manually; they SHALL NOT be generated from Drizzle.

### Requirement: Local API mirrors the Convex surface
`packages/local-api` SHALL expose REST endpoints that mirror the Convex queries and mutations the app uses, so the app's data layer is identical between dev and prod (only the transport/URL changes). It SHALL serve at minimum: menu (categories, items, patch), orders (list, get, create, update, board), seating (floors, tables, QR codes), reservations, ledger, and counters.

#### Scenario: App data layer is transport-agnostic
- **WHEN** the app's data-access code calls a query
- **THEN** the same code path SHALL work against the local API in dev and Convex in prod, switched only by `LOCAL_API_URL` vs `PUBLIC_CONVEX_URL`.

#### Scenario: Local API covers the app's needs
- **WHEN** the unified app runs locally
- **THEN** every page (guest ordering, board, menu, seating, reservations) SHALL function against the local API without missing endpoints.

### Requirement: Schema portability
The Drizzle schema SHALL use only Drizzle's portable SQLite-column types and SHALL avoid driver-specific SQL in application code, so the same schema definition works against both Turso and (for migration reference) a local file. Drizzle-kit migrations or a `push` script SHALL apply the schema to Turso.

#### Scenario: Push schema to Turso
- **WHEN** a developer runs the db push command
- **THEN** the full schema SHALL be created on the Turso database.

#### Scenario: Seed dev data
- **WHEN** a developer runs the seed command
- **THEN** Turso SHALL be populated with the seed menu (categories + items) and supporting dev data.

### Requirement: Dev SHALL NOT burn Convex free-tier quota
Iterating on data features locally SHALL consume zero Convex function calls. The Convex free-tier (team-shared, per `convex-free-tier-burn`) SHALL be reserved for production and explicit integration tests against a dev Convex deployment.

#### Scenario: Local iteration is free
- **WHEN** a developer rewipes and re-seeds the dev database ten times in a session
- **THEN** the Convex call count SHALL NOT increase.

#### Scenario: Shared dev URL
- **WHEN** a developer shares their local app URL with a teammate for a multi-device check (phone QR scan → board)
- **THEN** the teammate SHALL reach the same Turso-backed instance without each running a separate Convex project.
