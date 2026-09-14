## Purpose

A single SvelteKit application that hosts every surface of the platform — guest ordering, TV signage, the public restaurant site, and the staff command center — separated by route groups and served from two domains by host-based routing, deployed once to two Vercel projects.

## ADDED Requirements

### Requirement: Route group separation
The application SHALL organize its surfaces into SvelteKit route groups under `src/routes/`:
- `(guest)` — QR-driven ordering, order tracker, and TV signage. The performance-critical, public, SSR-rendered, form-post-first surface.
- `(public)` — the restaurant site: gallery, story, reservations, contact, informational menu.
- `(admin)` — the staff command center. Client-rendered (`ssr = false`), role-gated.
- `(tv-portrait)` — vertically-mounted TV signage output (no cursor, no interaction).

Each route group SHALL own its own `+layout.svelte` so that shared chrome, data-loading, and prerendering strategy are scoped to that surface.

#### Scenario: Guest surface is isolated
- **WHEN** a request hits any route outside `(admin)`
- **THEN** it SHALL NOT import or bundle admin-only code, and the guest `(guest)` layout SHALL apply its own lean chrome (no admin nav).

#### Scenario: Admin is client-rendered
- **WHEN** a request hits any route under `(admin)`
- **THEN** the admin layout SHALL set `ssr = false` and SHALL gate on a valid staff session before rendering the board.

### Requirement: Host-based domain routing
The application SHALL serve two domains from one build: `menu.fulala.cz` and `fulala.cz`. A root layout SHALL inspect the request host to select the default surface:
- `menu.fulala.cz` resolves to the `(guest)` ordering surface.
- `fulala.cz` resolves to the `(public)` site surface.

The `/admin` route group SHALL remain reachable on BOTH domains (same application, same routes).

#### Scenario: Menu domain lands on guest ordering
- **WHEN** a guest opens `https://menu.fulala.cz`
- **THEN** the root layout SHALL render the `(guest)` surface as the default.

#### Scenario: Main domain lands on public site
- **WHEN** a visitor opens `https://fulala.cz`
- **THEN** the root layout SHALL render the `(public)` surface as the default.

#### Scenario: Admin reachable from either domain
- **WHEN** a staff member opens `https://fulala.cz/admin/board` OR `https://menu.fulala.cz/admin/board`
- **THEN** the admin board SHALL render identically after session authentication.

### Requirement: Single build, two Vercel deployments
The application SHALL produce ONE build artifact that is deployed to BOTH existing Vercel projects (`fulala-live-menu`, `fulala-public`) without recreation, per decision D4. Each project's `vercel.json` SHALL point at the same `apps/web` build output and set its own domain.

#### Scenario: Deploy to menu project
- **WHEN** a deploy is triggered on the `fulala-live-menu` project
- **THEN** it SHALL build `apps/web` and serve it on `menu.fulala.cz`.

#### Scenario: Deploy to main project
- **WHEN** a deploy is triggered on the `fulala-public` project
- **THEN** it SHALL build `apps/web` and serve it on `fulala.cz`.

### Requirement: Backend surface selection
The application SHALL talk to exactly one backend surface at runtime, selected by environment:
- Production: Convex (configured via `PUBLIC_CONVEX_URL`).
- Local dev: a local API server (configured via `LOCAL_API_URL`), backed by Drizzle + Turso.

There SHALL be no runtime feature-flag switching between backends within a single deployment; the surface is fixed by env at build/deploy time.

#### Scenario: Production uses Convex
- **WHEN** `PUBLIC_CONVEX_URL` is set and the app runs in production
- **THEN** all data operations SHALL go to Convex; the local API SHALL NOT be called.

#### Scenario: Local dev uses the local API
- **WHEN** `LOCAL_API_URL` is set and the app runs locally
- **THEN** all data operations SHALL go to the local API server; Convex SHALL NOT be called.

### Requirement: Retire the two source apps
Once `apps/web` is live on both domains, `apps/web-menu` and `apps/web-route` SHALL be deleted from the repository. Their unique code SHALL have been migrated into `apps/web`; their Vercel projects SHALL be re-pointed, not replaced.

#### Scenario: No orphaned app after cutover
- **WHEN** `apps/web` serves both domains in production
- **THEN** `apps/web-menu` and `apps/web-site` SHALL NOT exist in the repo, and no deploy SHALL reference them.
