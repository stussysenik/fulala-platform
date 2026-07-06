## ADDED Requirements

### Requirement: Live domains served from the monorepo
The system SHALL serve both live domains from the `fulala-platform` monorepo, by
re-pointing the **existing** Vercel projects to it (not creating new projects), each with
a per-app Root Directory.

#### Scenario: menu.fulala.cz served from apps/web-menu
- **WHEN** `menu.fulala.cz` is requested after cutover
- **THEN** it is served by the `fulala-live-menu` project built from `fulala-platform` at Root Directory `apps/web-menu`
- **AND** it no longer builds from the `stussysenik/fulala-live-menu` repo

#### Scenario: fulala.cz served from apps/web-site
- **WHEN** `fulala.cz` / `www.fulala.cz` is requested after cutover
- **THEN** it is served by the `fulala-public` project built from `fulala-platform` at Root Directory `apps/web-site`
- **AND** it no longer builds from the `stussysenik/fulala.cz` repo

### Requirement: Menu reachable from the main-domain path
The system SHALL make the menu reachable at `fulala.cz/menu` via a 301 redirect to
`menu.fulala.cz`, without a transparent proxy or SvelteKit base-path change.

#### Scenario: /menu redirects to the subdomain
- **WHEN** a user requests `fulala.cz/menu`
- **THEN** the response is a 301 redirect to `menu.fulala.cz`
- **AND** `menu.fulala.cz` continues to serve the menu app at its root path unchanged

### Requirement: Build via the pnpm workspace
The system SHALL build each app on Vercel through the repo's pnpm workspace (not `npm`),
resolving the workspace from the repo root under the per-app Root Directory.

#### Scenario: web-menu builds with the pnpm workspace
- **WHEN** the `fulala-live-menu` project builds from the monorepo
- **THEN** install resolves the pnpm workspace from the repo root
- **AND** the build does not run an `npm install` that ignores the workspace

### Requirement: Continuous deploy history preserved
The system SHALL reuse the existing Vercel projects so that deployment history and
domain/env bindings remain continuous across the cutover.

#### Scenario: history stays in one continuous timeline
- **WHEN** the cutover completes
- **THEN** each project's past and new deployments live in the same project timeline
- **AND** existing custom domains and environment variables remain bound without re-entry

### Requirement: Old sources archived, not deleted
The system SHALL GitHub-archive (read-only, restorable) the two old standalone repos
rather than deleting them, and SHALL keep their prior deployments reachable for rollback.

#### Scenario: old repos archived
- **WHEN** the cutover is verified
- **THEN** `stussysenik/fulala-live-menu` and `stussysenik/fulala.cz` are GitHub-archived read-only
- **AND** neither is deleted

#### Scenario: prior deploy remains recoverable
- **WHEN** a rollback is needed after cutover
- **THEN** a prior deployment is still reachable at its immutable `*.vercel.app` URL
- **AND** it can be instant-rolled-back (re-promoted) without rebuilding

### Requirement: Behavior-preserving, revertible cutover
The cutover SHALL be verified on `*.vercel.app` preview/branch URLs before the live
domains are trusted, and the re-point SHALL be revertible.

#### Scenario: verify before trusting live domains
- **WHEN** the re-pointed projects redeploy from `main`
- **THEN** both apps are smoke-tested on their `*.vercel.app` URLs (canonical data, signage `/tv-*`, `/menu` redirect) before the live domains are relied upon

#### Scenario: cutover is revertible
- **WHEN** the cutover regresses live behavior
- **THEN** the project can be re-pointed back at the old repo, or a prior deployment instant-rolled-back
- **AND** no old repo or deployment was deleted that would block the revert
