# Deployment & Hosting

Both live domains served from the monorepo by re-pointing the existing Vercel projects (not
creating new ones), building through the pnpm workspace, preserving deploy history, archiving
(not deleting) the old repos, and serving both domains from the single canonical Convex
production backend.

## Requirements

### Requirement: Live domains served from the monorepo
The system SHALL serve both live domains from the `fulala-platform` monorepo, by re-pointing
the **existing** Vercel projects to it (not creating new projects), each with a per-app Root
Directory.

#### Scenario: menu.fulala.cz served from apps/web-menu
- **WHEN** `menu.fulala.cz` is requested after cutover
- **THEN** it is served by the `fulala-live-menu` project built from `fulala-platform` at Root
  Directory `apps/web-menu`
- **AND** it no longer builds from the `stussysenik/fulala-live-menu` repo

#### Scenario: fulala.cz served from apps/web-site
- **WHEN** `fulala.cz` / `www.fulala.cz` is requested after cutover
- **THEN** it is served by the `fulala-public` project built from `fulala-platform` at Root
  Directory `apps/web-site`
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
The system SHALL GitHub-archive (read-only, restorable) the two old standalone repos rather
than deleting them, and SHALL keep their prior deployments reachable for rollback.

#### Scenario: old repos archived
- **WHEN** the cutover is verified
- **THEN** `stussysenik/fulala-live-menu` and `stussysenik/fulala.cz` are GitHub-archived read-only
- **AND** neither is deleted

#### Scenario: prior deploy remains recoverable
- **WHEN** a rollback is needed after cutover
- **THEN** a prior deployment is still reachable at its immutable `*.vercel.app` URL
- **AND** it can be instant-rolled-back (re-promoted) without rebuilding

### Requirement: Behavior-preserving, revertible cutover
The cutover SHALL be verified on `*.vercel.app` preview/branch URLs before the live domains
are trusted, and the re-point SHALL be revertible.

#### Scenario: verify before trusting live domains
- **WHEN** the re-pointed projects redeploy from `main`
- **THEN** both apps are smoke-tested on their `*.vercel.app` URLs (canonical data, signage
  `/tv-*`, `/menu` redirect) before the live domains are relied upon

#### Scenario: cutover is revertible
- **WHEN** the cutover regresses live behavior
- **THEN** the project can be re-pointed back at the old repo, or a prior deployment
  instant-rolled-back
- **AND** no old repo or deployment was deleted that would block the revert

### Requirement: One centralized backend serves both domains in production
Both live domains SHALL read and write the **single** canonical Convex production deployment
`cheery-setter-27` (the prod of Convex project `fulala-platform`), which holds **both**
services' data — the menu/ordering/QR/KDS tables **and** the consolidated CMS tables
(`media`, `storyContent`, `galleryItems`, `reservations`, `adminUsers`, `adminSessions`). No
production frontend SHALL point at the dev deployment `fleet-corgi-5` or the empty seed-data
deployment `tremendous-herring-890`.

#### Scenario: menu.fulala.cz uses the one prod backend
- **WHEN** `menu.fulala.cz` (apps/web-menu) runs in production
- **THEN** its `VITE_CONVEX_URL` / `PUBLIC_CONVEX_URL` resolve to `https://cheery-setter-27.convex.cloud`
- **AND** it reads the real live menu data already present there

#### Scenario: fulala.cz uses the SAME prod backend
- **WHEN** `fulala.cz` (apps/web-site) runs in production
- **THEN** its `PUBLIC_CONVEX_URL` resolves to the same `cheery-setter-27` deployment
- **AND** it reads the consolidated CMS data from that one backend via web-menu's canonical
  `api` (web-site owns no backend)

#### Scenario: the decoy is rejected
- **WHEN** any production env is set for either app
- **THEN** it MUST NOT be `tremendous-herring-890` (empty seed-data decoy) or `fleet-corgi-5` (dev)

### Requirement: Names reflect the centralized platform, not the old split
The centralized backend and its hosting projects SHALL be named to reflect that they serve
the whole platform, not a single service. The Convex project SHALL be renamed from
`fulala-platform-menu` to `fulala-platform`; the Vercel projects that serve the live domains
SHALL carry platform-accurate names rather than the legacy `*-live-menu` / `*-public` split.
Auto-generated Convex deployment slugs (`cheery-setter-27`, `fleet-corgi-5`) are immutable
and are documented, not renamed.

#### Scenario: Convex project renamed
- **WHEN** the centralization is complete
- **THEN** the Convex project is named `fulala-platform` (its deployment URLs are unchanged —
  slugs are stable)

#### Scenario: hosting projects named for the platform
- **WHEN** the cutover is complete
- **THEN** the Vercel projects serving `menu.fulala.cz` and `fulala.cz` have platform-accurate
  names, and the throwaway `web-menu` / `web-site` projects are deleted or renamed into the
  canonical pair

### Requirement: Deploys are git-connected, never ad-hoc CLI pushes
Both hosting projects SHALL deploy by **git connection** to the single repo
`github.com/stussysenik/fulala-platform` (production branch `main`), so every deploy
originates from a `git push`. Deploying by ad-hoc `vercel` CLI push (which produces git-less
orphan projects) SHALL NOT be the deploy path. The two CLI-orphan projects `web-menu` /
`web-site` (`*-seven.vercel.app`, "Connect Git Repository", no domain) SHALL be deleted.

#### Scenario: production deploys come from git push
- **WHEN** `main` is updated on `github.com/stussysenik/fulala-platform`
- **THEN** each connected project (Root Directory `apps/web-menu` / `apps/web-site`) builds and
  deploys automatically
- **AND** no production deploy depends on a local `vercel deploy` CLI invocation

#### Scenario: CLI-orphan projects removed
- **WHEN** the cutover is complete
- **THEN** the git-less `web-menu` / `web-site` orphan projects are deleted (they hold no
  domain and no history worth keeping)

### Requirement: Local development mirrors the one backend, and dev data reflects prod
Local development SHALL read the **one** Convex project's **dev** deployment `fleet-corgi-5`
from every app (there is no separate per-app backend; `apps/web-site` owns no `convex/` and
imports web-menu's canonical `api`). To fix "localhost does not reflect production", the
`fleet-corgi-5` dev deployment SHALL be loaded with a copy of the real production data from
`cheery-setter-27`, so localhost shows the real menu/content while never writing to the live
prod deployment.

#### Scenario: every app's localhost points at the one dev deployment
- **WHEN** any app runs locally
- **THEN** its `PUBLIC_CONVEX_URL` / `VITE_CONVEX_URL` resolves to `https://fleet-corgi-5.convex.cloud`
- **AND** no app points at a private per-app deployment (e.g. the retired `local:3214` /
  `fulala-platform-site`)

#### Scenario: dev data mirrors prod so localhost reflects production
- **WHEN** the dev deployment is refreshed
- **THEN** `fleet-corgi-5` is loaded (import) with a snapshot of `cheery-setter-27`'s real data
- **AND** localhost renders the real menu/content instead of sparse seed data
- **AND** local writes affect only `fleet-corgi-5`, never the live `cheery-setter-27`
