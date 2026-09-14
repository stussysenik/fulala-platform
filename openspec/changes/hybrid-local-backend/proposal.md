## Why

Every data-modeling change today deploys to shared cloud Convex state (`cheery-setter-27`)
just to be tried: schema fields like `portionGrams`/`size`, new models, migrations. That is slow,
costs free-tier calls, and mutates the box the phone and TV read from while you are still
figuring the shape out. D24 (committed to `CLAUDE.md`) mandates a different discipline:

**Local dev is Drizzle + SQLite. Production is Convex. Never the reverse.**

Right now there is no local data path at all — the guest menu, TV signage, and admin read
Convex directly through the generated client. To prototype a schema change you must
`convex deploy`. The free-tier burn (1M calls from a reconnect loop) was a symptom of this
tight coupling to a live cloud box for iteration.

The fix is a backend-agnostic data layer with two implementations — SQLite via Drizzle for
local dev, Convex for production — selected by env at build time so the production bundle
never contains the SQLite path. The pure domain layer (`src/lib/domain/`) already has no
backend dependency; local dev should exercise exactly the same logic Convex runs.

## What Changes

- **NEW `hybrid-local-backend` capability** — a data-access abstraction the menu read path
  (guest menu + TV signage) can run against either SQLite (local) or Convex (production):
  - A repository interface for categories + menuItems (`src/lib/data/menuRepository.ts`).
  - A Drizzle + SQLite implementation (`src/lib/data/sqlite/`) with a Drizzle schema
    mirroring the Convex `categories` and `menuItems` tables.
  - A Convex implementation (`src/lib/data/convex/`) wrapping the existing generated client.
  - A build-time switch (`VITE_BACKEND`) selecting the implementation; production builds
    statically resolve to Convex and tree-shake out the SQLite path — a guest never hits
    Drizzle.
  - A local seed that populates SQLite from the same single source of truth
    (`convex/seed.ts` MENU data), so local and cloud start from identical content.
- The guest menu and TV signage pages read through the repository, not the Convex client
  directly.
- Orders / payments / ledger (the money path) stay Convex-only for this change — they are
  load-bearing and realtime-gated; moving them is a later phase.

## Impact

- Affected specs: **NEW** `hybrid-local-backend`.
- Affected code: new `src/lib/data/` tree; `apps/web-menu/package.json` (Drizzle +
  better-sqlite3 dev deps); `apps/web-menu/.env.local` (`VITE_BACKEND`); the guest menu and
  TV page data loads. `src/lib/domain/` is unchanged (already backend-agnostic).
- No production behavior change: the production build selects Convex exactly as today.
- Relationship: fulfills D24 in `CLAUDE.md`; extends the "prototype locally, port to
  Convex by hand" discipline to the menu read path.
