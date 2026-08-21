# Platform Foundation

One Turborepo monorepo as the central platform, with all business logic in UI-agnostic
packages, local-first dev parity against a dedicated dev Convex deployment, and no production
writes during the migration.

## Requirements

### Requirement: Single Turborepo as the central platform
The system SHALL be organized as one Turborepo monorepo rooted at the repository root,
containing both existing applications and all shared packages, so that all Fulala services
live in one place and share code through workspace packages.

#### Scenario: Workspace layout
- **WHEN** the repository is checked out
- **THEN** it contains `apps/web-site`, `apps/web-menu`, `packages/backend`, `packages/domain`,
  `packages/ui`, and `packages/config` as workspace members
- **AND** a root `turbo.json` defines `dev`, `build`, `check`, and `test` pipelines with correct
  task dependencies

#### Scenario: Existing apps preserved, not rewritten
- **WHEN** an existing app (`fulala.cz` or `menu.fulala.cz`) is brought into the monorepo
- **THEN** its SvelteKit + Svelte 5 + Tailwind 4 source is moved in intact and re-pointed at
  shared packages
- **AND** no UI rewrite or CSS-framework change is performed as part of this change

### Requirement: Headless domain separation
The system SHALL keep all business logic in UI-agnostic packages (`packages/domain`,
`packages/backend`) so that a future Swift / Flutter / Capacitor client can consume the same
logic and backend without depending on any web framework.

#### Scenario: No business logic in components
- **WHEN** a Svelte component needs pricing, VAT, order-state, or validation behavior
- **THEN** it imports the result from `@fulala/domain` or a Convex function
- **AND** the component contains no money math, no state-transition rules, and no validation
  logic of its own

#### Scenario: Domain package has no UI dependency
- **WHEN** `@fulala/domain` is built in isolation
- **THEN** it compiles with no dependency on `svelte`, `@sveltejs/kit`, or any DOM API

### Requirement: Local-first development parity
The system SHALL be fully runnable and verifiable on localhost against a local or dedicated
dev Convex deployment, with no dependency on production.

#### Scenario: One command boots the platform locally
- **WHEN** a developer runs the documented dev command at the root
- **THEN** both web apps and the local Convex backend start and are reachable on localhost
- **AND** the apps function end-to-end without contacting any production deployment

### Requirement: Production isolation
The system SHALL NOT read from, write to, or deploy to any production environment during this
change.

#### Scenario: Production links untouched
- **WHEN** any task in this change is executed
- **THEN** the live deployments `fulala.cz`, `menu.fulala.cz`, Convex `jovial-perch-285`,
  and Convex `cheery-setter-27` receive no writes and no deploys
- **AND** production provisioning is performed only in a later, separately-approved phase
  gated on explicit owner sign-off

### Requirement: Strangler migration sequence
The system SHALL adopt the unified backend incrementally so that no surface goes dark during
migration.

#### Scenario: Ordered cutover
- **WHEN** migration proceeds
- **THEN** the unified backend is stood up first, the data-richer menu app is migrated to it
  next, the site app is re-pointed afterward, and the duplicate legacy tables are retired last
- **AND** each step is independently verifiable in localhost before the next begins
