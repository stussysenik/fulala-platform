## Purpose

One staff command center under `/admin` that is the single source of truth for operating the restaurant — the board, menu, orders, staff, finance, and configuration — replacing the two parallel admin surfaces that previously lived in `web-menu` and `web-site`.

## ADDED Requirements

### Requirement: Single admin route group
All admin functionality SHALL live under one `(admin)` route group at `/admin`. The following tool routes SHALL exist as pages within it:

Board & operations: `board` (default home), `order-entry`, `history`, `states`, `analytics`, `events`.
Menu & content: `menu`, `canvas`, `displays`, `displays/compose/[slug]`, `schedule`, `preview`.
People & access: `staff`, `membership`, `quests`.
Money: `revenue`, `costs`, `shopping`, `print`.
Reservations & floor: `reservations`, `seating`.
Identity & media: `qr-codes`, `media`, `gallery`.
Appearance: `theme`, `layout`.
Session: `login`, `logout`.

#### Scenario: Admin home is the board
- **WHEN** an authenticated staff member opens `/admin`
- **THEN** they SHALL be redirected to `/admin/board`, the command center home.

#### Scenario: Every tool route renders
- **WHEN** a staff member navigates to each route listed above
- **THEN** that tool's page SHALL render without a 404.

### Requirement: Admin is the union of both legacy admins
The centralized admin SHALL be the union of the `web-menu` admin routes (board, menu, canvas, print, analytics, theme, events, schedule, seating, displays, states, order-entry, layout, history) and the `web-site` admin routes (gallery, reservations, shopping, membership, qr-codes, costs, staff, media, revenue, quests). No tool present in either legacy admin SHALL be lost in the merge.

#### Scenario: web-menu tools preserved
- **WHEN** the merge is complete
- **THEN** theme editing, display composition, states timeline, order entry, and print SHALL be present under `/admin`.

#### Scenario: web-site tools preserved
- **WHEN** the merge is complete
- **THEN** revenue, costs, staff, membership, quests, QR codes, and media SHALL be present under `/admin`.

### Requirement: Role-gating enforced server-side
Every admin mutation SHALL be gated by staff role on the server, per decision D8. The four roles are `owner`, `manager`, `waiter`, `kitchen`. UI gating (hiding a button) is a convenience, never the enforcement.

#### Scenario: Waiter cannot void an order
- **WHEN** a `waiter`-role session calls an order-cancellation mutation
- **THEN** the server SHALL reject it, regardless of whether the button is hidden in the UI.

#### Scenario: Role changes apply at the mutation boundary
- **WHEN** a mutation is defined with a minimum role
- **THEN** `requireRole` SHALL enforce it at the mutation before any domain logic runs.

### Requirement: Board is the command center home
`/admin/board` SHALL show every live order across all order types (`dine_in`, `preorder`, `delivery`, `retail`), sorted by `dueAt` (when it must be ready). It SHALL render one unified timeline, not a separate view per type, per decision D15.

#### Scenario: All order types on one board
- **WHEN** orders of each type exist
- **THEN** the board SHALL list them together, sorted by `dueAt`.

#### Scenario: Board reflects live state
- **WHEN** an order's kitchen status changes (e.g., `preparing` → `ready`)
- **THEN** the board SHALL reflect the change in real time via the active backend's live query (Convex in production, polling/subscription equivalent in local dev).

### Requirement: Menu management is the single menu editor
`/admin/menu` SHALL be the sole menu editor. The locked-design suite (autofit containment, live preview, bilingual name editing) and item editing (price, availability, allergens, dietary tags, modifiers) SHALL live here and write to one menu source.

#### Scenario: Editing an item updates all surfaces
- **WHEN** a menu item's price or availability changes in `/admin/menu`
- **THEN** the guest ordering surface, TV signage, and public menu SHALL reflect the change without a separate sync step.

### Requirement: Auth-gated entry
`/admin/login` SHALL authenticate a staff session. Unauthenticated requests to any `/admin/*` route SHALL redirect to `/admin/login`. An authenticated session SHALL grant access to the board and authorized tools.

#### Scenario: Unauthenticated redirect
- **WHEN** an unauthenticated user opens `/admin/board`
- **THEN** they SHALL be redirected to `/admin/login`.

#### Scenario: Authenticated access
- **WHEN** a user with a valid staff session opens `/admin/board`
- **THEN** the board SHALL render.
