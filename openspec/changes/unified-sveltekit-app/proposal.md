## Why

The platform runs on two SvelteKit apps (`web-menu`, `web-site`) with duplicated, drifting admin surfaces — board, menu, canvas, and print are each built twice — and two different Convex deployments (`cheery-setter-27`, `fleet-corgi-5`). The shared packages meant to centralize them (`packages/admin`, `packages/backend`, `packages/convex`, `packages/domain`) are empty shells; the centralization was planned but never built. This multiplies maintenance and splits the command center. Merging into one app with one admin and one production backend removes the drift at its source.

## What Changes

- **Merge `web-menu` and `web-site` into a single SvelteKit app** (`apps/web`) using route groups for surface separation: `(guest)` for QR/TV ordering, `(public)` for the site (gallery, story, reservations, contact), `(admin)` for the command center.
- **Collapse the two admin surfaces into one `/admin`** — the union of both apps' admin routes, single source of truth for board, menu, canvas, print, staff, revenue, costs, membership, QR, media, etc.
- **One production Convex backend** — single deployment as the source of truth for guest and staff surfaces (resolving the current two-deployment drift). Local dev still uses the hybrid backend; production is Convex only.
- **Hybrid backend: Drizzle + Turso for local dev, Convex for production** — amends D24 (was SQLite). Turso gives a shareable dev URL with zero Convex free-tier burn. The local Hono API server (`packages/local-api`) is re-pointed at Turso and extended to cover the full Convex surface the app needs for offline dev.
- **Multi-domain deployment** — the single app serves both `menu.fulala.cz` and `fulala.cz` via host-based routing in a root layout; both existing Vercel projects (`fulala-live-menu`, `fulala-public`) point at the same app per D4.
- **Empty shared packages removed or populated** — `packages/admin`, `packages/backend`, `packages/convex`, `packages/domain` are either filled with real code or deleted; no hollow shells left behind.

**BREAKING**: `apps/web-menu` and `apps/web-site` are superseded by `apps/web`. Their Vercel projects are re-pointed, not recreated (D4). The `PUBLIC_CONVEX_URL` env var across both apps resolves to a single deployment.

## Capabilities

### New Capabilities
- `unified-app`: Single SvelteKit app shell — route groups (`(guest)`, `(public)`, `(admin)`), host-based domain routing for `menu.fulala.cz` / `fulala.cz`, shared root layout, and the build/deploy config that maps one app to two Vercel projects.
- `centralized-admin`: One admin command center at `/admin` — board, menu management, canvas editor, print, staff/roles, revenue, costs, membership, QR codes, media, reservations, schedule, seating, displays, theme. Replaces the two parallel admin surfaces in `web-menu` and `web-site`.
- `hybrid-backend`: Drizzle + Turso as the dev backend with a local API server mirroring the Convex surface, Convex as the only production backend. Amends D24 (Turso replaces SQLite). Includes the driver swap in `packages/local-db`, the Turso-backed `packages/local-api`, and the env-var contract the app uses to switch surfaces between dev and prod.

### Modified Capabilities
- (none — no existing specs to delta; this is greenfield)

## Impact

- **Apps**: `apps/web-menu`, `apps/web-site` → `apps/web`. Guest ordering (`(guest)`), TV signage (`(tv-portrait)`), public site (`(public)`), and admin (`(admin)`) move in as route groups.
- **Backend**: `packages/local-db` swaps better-sqlite3 for `@libsql/client` (Turso). `packages/local-api` re-points at Turso and extends its route surface. One Convex deployment becomes production; the other is retired/merged.
- **Packages**: `packages/admin`, `packages/backend`, `packages/convex`, `packages/domain` — populated with real shared code or removed.
- **Deploy**: `vercel.json` updated for single-app, multi-domain. Both Vercel projects (`fulala-live-menu`, `fulala-public`) re-pointed per D4.
- **Env**: `PUBLIC_CONVEX_URL` unified to one deployment; new `TURSO_DATABASE_URL` / `TURSO_AUTH_TOKEN` for local dev.
- **Decisions**: D24 amended (Turso for SQLite).
