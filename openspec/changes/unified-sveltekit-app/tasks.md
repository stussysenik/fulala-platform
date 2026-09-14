## 1. Backend — Turso driver swap

- [ ] 1.1 Create the Turso database (`turso db create fulala-dev`) and generate an auth token; add `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` to `.env.local` (git-crypt encrypted). Verify: `turso db show fulala-dev` prints the URL.
- [ ] 1.2 Swap `packages/local-db/src/client.ts` from `better-sqlite3` + `drizzle-orm/better-sqlite3` to `@libsql/client` `createClient({ url, authToken })` + `drizzle-orm/libsql`. Keep the schema import and export shape identical. Verify: file has no `better-sqlite3` import.
- [ ] 1.3 Swap `packages/local-db/src/push.ts` to use `@libsql/client` for DDL execution (same DDL string, executed via `client.execute()` / `client.batch()` instead of `sqlite.exec()`). Verify: file has no `better-sqlite3` import.
- [ ] 1.4 Update `packages/local-db/package.json`: remove `better-sqlite3` and `@types/better-sqlite3`; add `@libsql/client`. Update `packages/local-api/package.json` to drop its direct `better-sqlite3` dependency (it gets the db via `@fulala/local-db`). Verify: `pnpm install` resolves with no `better-sqlite3` in either lockfile entry.
- [ ] 1.5 Update `packages/local-db/drizzle.config.ts` `dbCredentials` to read `TURSO_DATABASE_URL` (+ authToken) instead of a local file path. Verify: config reads the env var.
- [ ] 1.6 Run the schema push against Turso and seed it (`db:push` then `db:seed`). Verify: all 20 tables exist on Turso and the 81-item menu seed returns successfully.

## 2. Local API — re-point at Turso

- [ ] 2.1 Re-point `packages/local-api` at the Turso-backed `@fulala/local-db`; smoke-test existing endpoints (`/health`, `/menu/categories`, `/menu/items`, `/orders/board`). Verify: `curl localhost:3210/menu/items` returns the seeded 81 items.
- [ ] 2.2 Extend the local API with the endpoints the merged app needs that are not yet covered: board mutations, staff, media, gallery, canvas, QR codes. Verify: each new endpoint is reachable and returns/accepts the expected shape.

## 3. App merge — scaffold

- [ ] 3.1 Scaffold `apps/web` as a SvelteKit app (TypeScript, same toolchain as the existing apps). Add a root `+layout.server.ts` that reads the request host and sets `data.surface` (`guest` | `public`). Add a root `+layout.svelte` that picks default chrome by surface. Verify: `pnpm --filter web dev` boots.
- [ ] 3.2 Implement the env contract: `PUBLIC_CONVEX_URL` for production, `LOCAL_API_URL` (default `http://localhost:3210`) for local dev, plus the Turso vars for the db package. Verify: app reads the correct surface URL from env in each mode.
- [ ] 3.3 Add `apps/web/vercel.json` mirroring the existing projects' build/install commands. Verify: config is valid Vercel schema.

## 4. App merge — migrate surfaces (low risk first)

- [ ] 4.1 Migrate `(public)` from `web-site`: routes `gallery`, `story`, `reservations`, `contact`, `menu`, plus the public `+layout.svelte` and shared components. Verify: each public route renders under `apps/web`.
- [ ] 4.2 Migrate `(guest)` from `web-menu`: QR ordering (`t/[token]`), order tracker (`order/`), and the `(tv-portrait)` signage group. Verify: the guest ordering flow renders and is SSR/form-post-capable.
- [ ] 4.3 Run a full typecheck + build of `apps/web` after the surface migrations. Verify: zero type errors, build succeeds.

## 5. App merge — centralized admin

- [ ] 5.1 Reconcile overlapping admin routes (board, menu, canvas, print) — pick the fuller implementation per tool (`web-site` for operations: revenue/costs/staff/membership/quests; `web-menu` for design: theme/layout/displays/states/order-entry). Verify: single implementation per route, no duplicate files.
- [ ] 5.2 Build `(admin)` as the union of both legacy admins with one `+layout.svelte` (role gate, nav) and one `login`/`logout`. Verify: every route in spec `centralized-admin` "Single admin route group" resolves.
- [ ] 5.3 Wire the admin board to sort all order types by `dueAt` and render one unified timeline. Verify: orders of each type appear together, sorted by due time.
- [ ] 5.4 Point the merged app at the local API and verify the full app runs offline against Turso (guest ordering, board, menu editor, seating). Verify: complete user journey works without Convex.

## 6. Deploy & Convex consolidation

- [ ] 6.1 Diff `cheery-setter-27`'s Convex schema against `web-site`'s data needs (gallery, story, membership). Extend the Convex schema/functions on `cheery-setter-27` to cover any gaps. Verify: prod schema covers both surfaces.
- [ ] 6.2 Re-point both Vercel projects (`fulala-live-menu`, `fulala-public`) at `apps/web`; deploy to both domains. Verify: both domains serve the unified app.
- [ ] 6.3 Verify there is no production data on `fleet-corgi-5`; retire it. Verify: `fleet-corgi-5` is unused and both domains read/write `cheery-setter-27` only.
- [ ] 6.4 Switch production `PUBLIC_CONVEX_URL` to the single deployment; verify live ordering and board. Verify: a real order placed on `menu.fulala.cz` appears on the board on `fulala.cz`.

## 7. Cleanup

- [ ] 7.1 Delete `apps/web-menu` and `apps/web-site` from the repository. Verify: neither directory exists; the build still passes.
- [ ] 7.2 Populate or delete the empty shared packages (`packages/admin`, `packages/backend`, `packages/convex`, `packages/domain`). Verify: no empty package directories remain.
- [ ] 7.3 Update `docs/DECISIONS.md` D24 to `agreed` with the Turso amendment; archive this change. Verify: D24 status is `agreed`.
