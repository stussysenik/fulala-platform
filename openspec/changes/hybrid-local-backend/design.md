## Context

`apps/web-menu` reads all menu data through the generated Convex client
(`convex/_generated/api` + `useQuery`). The guest menu (`/`, TV signage) and admin menu
surfaces are thin projections of those Convex queries. There is no local data path, so
every schema experiment deploys to the shared cloud box (`cheery-setter-27`) — slow, costly,
and risky while iterating.

`src/lib/domain/` is already a pure, backend-agnostic layer (board, pricing, order state
machine, menu-item helpers) with vitest coverage. It takes plain inputs and returns plain
outputs; it never imports Convex. That is the seam: a data layer that feeds the domain
layer can have two backends without the domain knowing.

The Convex schema (`categories`, `menuItems`, plus orders/payments/ledger) is document-
shaped and uses Convex-specific types (`v.id`, `v.union` of literals, nested option
objects). Drizzle + SQLite is relational. D24 is explicit: **no transpiler**, write locally
and port to Convex by hand. So the Drizzle schema is a hand-written relational mirror of the
subset of Convex data the read path needs — not an auto-generated copy.

## Goals / Non-Goals

**Goals**
- A repository interface (`menuRepository`) that the menu read path depends on, with two
  implementations: SQLite/Drizzle (local) and Convex (production).
- Selecting the implementation is a build-time decision via `VITE_BACKEND`; the production
  bundle statically resolves to Convex and tree-shakes the SQLite path so a guest never
  hits Drizzle (D24: "No runtime toggle").
- Local dev exercises the same domain logic (`src/lib/domain/`) against SQLite that
  production runs against Convex.
- A local seed populates SQLite from the same MENU source of truth as the Convex seed, so
  local and cloud content match.
- Production behavior is unchanged: when `VITE_BACKEND` is not `local`, the app is
  identical to today.

**Non-Goals**
- Orders, payments, ledger, auth, realtime. These are load-bearing and/or realtime-gated;
  they stay Convex-only this change. Moving them is a later phase.
- A transpiler/generator from Drizzle → Convex or vice versa (D24 forbids it).
- Replacing Convex reactivity in production. Convex stays the only production backend.
- Admin write paths (mutations) over SQLite. This change covers the read path; writes are
  a later phase.

## Decisions

### D1 — Repository interface, not direct Convex calls in pages
Pages call `menuRepository.listCategories()` / `listItems(categoryId)`, not
`useQuery(api.menuItems.list)`. The interface is the seam; implementations are swappable.
This is the only way to satisfy "local dev exercises the same logic" without a runtime
toggle in the guest path.

### D2 — Build-time backend selection via `VITE_BACKEND`
`src/lib/data/index.ts` re-exports the active implementation based on
`import.meta.env.VITE_BACKEND === 'local'`. Vite inlines this at build time and dead-code-
eliminates the unused branch, so the production bundle contains only Convex code. Local
`.env.local` sets `VITE_BACKEND=local`; production builds omit it (defaults to Convex). This
honors "no runtime toggle" — the decision is compiled in, not per-request.

### D3 — SQLite via Drizzle + better-sqlite3
`better-sqlite3` (synchronous, file-backed, no server) is the simplest local store and
matches SQLite's zero-admin model. Drizzle gives typed queries and a schema definition that
reads close to the Convex schema, easing the hand-port. The DB file lives at a fixed path
(`.data/local.db`, gitignored) and is created/migrated on seed.

### D4 — Relational mirror, hand-written
The Drizzle schema mirrors `categories` and `menuItems` (the read path's tables) as
relational tables with a real FK (`categoryId`). Document-shaped fields (option groups,
modifiers, allergen arrays) are stored as JSON text columns — pragmatic for a read-path
mirror, and the repository deserializes them into the domain types the pages already use.
No auto-generation; port new fields by hand in both directions.

### D5 — Seed from the single source of truth
`convex/seed.ts` holds the canonical MENU array. The local seed imports that same shape and
writes it into SQLite, so local and cloud start identical. The Convex seed stays the source
of truth; the SQLite seed is a consumer.

## Open Questions

- Should the SQLite seed run as a script (`pnpm db:seed`) invoked manually, or auto-run
  when `VITE_BACKEND=local` and the DB is empty? Leaning manual script (explicit, matches
  "port by hand" discipline).
- JSON-column ergstics for `optionGroups`/`modifiers`: accept text columns for the read
  path, or normalize into child tables later? Leaning text columns for this phase.
