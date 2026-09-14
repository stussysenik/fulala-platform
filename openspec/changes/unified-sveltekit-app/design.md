## Context

Two SvelteKit apps drift in parallel: `apps/web-menu` (guest ordering + an admin with design tools) on `cheery-setter-27.convex.cloud`, and `apps/web-site` (public site + an admin with operations tools) on `fleet-corgi-5.convex.cloud`. Board/menu/canvas/print are each built twice. The four shared packages (`admin`, `backend`, `convex`, `domain`) are empty shells. The only packages with real code are `local-db` (Drizzle + better-sqlite3, with a hand-written DDL `push.ts`) and `local-api` (Hono server mirroring part of the Convex surface). The Turso CLI is already installed; no Turso database exists yet. Both apps deploy via their own `vercel.json` to two Vercel projects (`fulala-live-menu` → `menu.fulala.cz`, `fulala-public` → `fulala.cz`) per D4.

See proposal.md for motivation. See specs for the requirements this design satisfies.

## Goals / Non-Goals

**Goals:**
- One SvelteKit app (`apps/web`) serving all surfaces via route groups, deployed to both domains.
- One `/admin` that is the union of both legacy admins.
- Drizzle + Turso as the dev backend, a single Convex deployment as production.
- A local API server that mirrors enough of the Convex surface for full offline dev.
- Empty shared packages removed or populated — no hollow shells left behind.

**Non-Goals:**
- Rewriting the Convex production functions or schema. Convex stays as-is; only the deployment target count changes (two → one).
- Migrating the Convex data model to Drizzle. Drizzle is a dev-only prototyping sandbox; the Convex schema remains the production source of truth.
- Changing the guest-ordering UX or admin feature set. This is a merge, not a redesign — behavior is preserved.
- Consolidating the two Vercel projects into one. D4 keeps both projects; they are re-pointed, not replaced.

## Decisions

### D-A. Merge order: backend first, then app, then Convex consolidation
Swap the driver and prove the unified app against Turso *before* touching Convex deployments. Rationale: the driver swap is the smallest, most isolated change and de-risks everything after it — if the app runs on one backend surface, retargeting Convex is just a config change. Doing the app merge first would couple two big changes (restructure + new backend) and make rollback expensive.

### D-B. Driver swap: better-sqlite3 → `@libsql/client` (Turso)
`packages/local-db/src/client.ts` and `push.ts` currently import `better-sqlite3` and `drizzle-orm/better-sqlite3`. Both are re-pointed at `@libsql/client`'s `createClient({ url, authToken })` and `drizzle-orm/libsql`. The Drizzle schema (`schema.ts`) is untouched — it uses only portable `drizzle-orm/sqlite-core` column types. `package.json` swaps `better-sqlite3` + `@types/better-sqlite3` for `@libsql/client`.

Alternative considered: keep better-sqlite3 for local files *and* add libsql, selected by env. Rejected — that's two drivers to maintain, exactly the "no second backend to maintain" constraint the user set. Turso is the single default; a local file is reachable through the same libsql driver if ever needed (libsql accepts `file:` URLs).

### D-C. App structure: route groups, not packages
The merged app uses SvelteKit route groups — `(guest)`, `(public)`, `(admin)`, `(tv-portrait)` — all under `apps/web/src/routes/`. Shared admin components live under `apps/web/src/lib/components/admin/`, not in a `packages/admin` package. Rationale: the empty `packages/admin` was never shipped; extracting to a package earns nothing until there's a second consumer, and the user explicitly wants one app. Route groups give surface separation (different layouts, different prerender rules, different bundle boundaries) without cross-package build coupling.

### D-D. Multi-domain routing: host-inspecting root layout
A root `+layout.server.ts` reads `event.url.host` (or a `Host` header) and sets a `data.surface` value (`guest` | `public`). The root `+layout.svelte` uses it to pick default chrome and the index page. `/admin` is reachable on both domains (same app, same routes). This avoids any runtime backend switching — the domain only selects *which surface is default*, not which backend (that's env-driven per spec `unified-app`).

Alternative considered: two separate deployments with different `BASE_PATH`. Rejected — duplicate builds, duplicate deploys, and the two domains have different default surfaces but share `/admin`, which base-path routing handles awkwardly.

### D-E. Convex consolidation: retire `fleet-corgi-5`, keep `cheery-setter-27` as production
`web-menu`'s `cheery-setter-27` is MENU-PROD and already the live menu backend; `web-site`'s `fleet-corgi-5` is a separate dev-era deployment. Retire `fleet-corgi-5` and extend `cheery-setter-27`'s schema/functions to cover the site's needs (gallery, story, reservations, membership, etc.), then point both domains at it. This keeps the production menu backend stable while the site's data model migrates onto it.

Open question: whether `cheery-setter-27`'s current schema already covers the site's needs or needs extension — answered in the tasks phase by diffing `web-site`'s assumed data against `web-menu/convex/schema.ts`.

### D-F. Local API: extend `packages/local-api` to the full app surface
The current Hono server covers menu/orders/seating/reservations/ledger/counters but not board mutations, staff, media, gallery, or canvas. It is extended endpoint-by-endpoint as the merge brings those admin tools over, so the app runs offline. Each endpoint is a thin Drizzle translation of the corresponding Convex function — the local API is a dev mirror, not a reimplementation of business logic.

## Risks / Trade-offs

- **[Turso auth token in env]** → token must live in `.env.local` (git-crypt encrypted per D3), never printed. Same handling as `PUBLIC_CONVEX_URL`.
- **[Schema drift between Drizzle and Convex]** → the Drizzle schema is dev-only; drift is acceptable by design (D24). The risk is a developer trusting Drizzle schema as production truth. Mitigation: the Convex schema remains canonical; Drizzle schema files carry a header comment stating they are a dev mirror.
- **[App merge is large]** → moving two apps' routes, layouts, and ~30 admin components risks regressions on the guest surface (the showcase, D16). Mitigation: merge surface-by-surface with a build/typecheck gate after each; guest ordering is migrated last so it's validated against the final structure.
- **[Convex retirement data]** → `fleet-corgi-5` may hold data not in `cheery-setter-27`. Mitigation: before retiring, export/verify; if production data lives there, migrate it. (Likely dev-only, but verified, not assumed.)
- **[Two Vercel projects, one build]** → both projects must build identically. Mitigation: identical `vercel.json` build command pointing at `apps/web`; domain split is purely DNS/Vercel project config, not build config.

## Migration Plan

**Phase 1 — Backend (isolated, no app changes):**
1. Create the Turso database (`turso db create`) and capture URL + auth token into `.env.local`.
2. Swap `local-db` driver: `client.ts`, `push.ts`, `package.json` → `@libsql/client` + `drizzle-orm/libsql`. Update `drizzle.config.ts` credentials.
3. Push schema + seed to Turso; verify with the existing seed script.
4. Re-point `local-api` at the Turso-backed `local-db`; smoke-test the current endpoints.

**Phase 2 — App merge (biggest phase, surface-by-surface):**
5. Scaffold `apps/web` (SvelteKit, root layout, host-based routing, env contract).
6. Migrate `(public)` from `web-site` (gallery, story, reservations, contact, menu) — lowest risk, no overlap with web-menu.
7. Migrate `(guest)` from `web-menu` (QR ordering `t/[token]`, order tracker, `(tv-portrait)`).
8. Build `(admin)` as the union of both legacy admins; reconcile the overlapping routes (board, menu, canvas, print) to single implementations.
9. Point `apps/web` at the local API; verify the full app runs offline against Turso.

**Phase 3 — Deploy & Convex consolidation:**
10. Re-point both Vercel projects at `apps/web`; deploy to both domains.
11. Extend `cheery-setter-27` (or the chosen prod deployment) to cover the site's data needs; retire `fleet-corgi-5`.
12. Switch production env to Convex; verify live.
13. Delete `apps/web-menu` and `apps/web-site`; populate or delete the empty shared packages.

**Rollback:** each phase gates on a green build + typecheck. Phase 1 is non-destructive (old apps untouched). Phase 2 is additive (old apps still live until Phase 3 step 13). Phase 3 is reversible by re-pointing Vercel at the old apps until the cutover is confirmed.

## Open Questions

- Does `cheery-setter-27`'s Convex schema already cover the site's data (gallery, story, membership), or does Phase 3 require schema additions? → answered by diffing in the tasks phase.
- Is there production data on `fleet-corgi-5` that must be migrated before retirement? → verified in Phase 3 step 11.
- Which admin routes from the two implementations are "canon" where they overlap (e.g., `web-site`'s operations-suite board vs `web-menu`'s design-tools board)? → resolved in Phase 2 step 8 by picking the fuller implementation per tool.
