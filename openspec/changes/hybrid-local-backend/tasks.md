# Tasks — hybrid-local-backend

Each step is independently verifiable. Production behavior must be unchanged: with
`VITE_BACKEND` unset, the app behaves exactly as today.

## 1. Dependencies + config
- [ ] 1.1 Add dev deps to `apps/web-menu/package.json`: `drizzle-orm`, `better-sqlite3`,
      `drizzle-kit` (dev), and `@types/better-sqlite3` (dev). Pin versions.
- [ ] 1.2 Add `VITE_BACKEND=local` to `apps/web-menu/.env.local` (local only; never
      production). Add `.data/` to `.gitignore` (SQLite file lives there).
- [ ] 1.3 `pnpm install` resolves; types resolve.

## 2. Drizzle schema + connection (D3, D4)
- [ ] 2.1 Create `src/lib/data/sqlite/schema.ts` — Drizzle tables mirroring `categories`
      and `menuItems` (read-path fields). Document-shaped fields (`optionGroups`,
      `modifiers`, allergen arrays) as JSON-text columns.
- [ ] 2.2 Create `src/lib/data/sqlite/client.ts` — opens `better-sqlite3` at
      `.data/local.db` (created if absent), exports a `db` Drizzle instance.
- [ ] 2.3 Verify: importing the client does not execute at production build time
      (lazy, behind the build-time switch).

## 3. Repository interface + Convex implementation (D1)
- [ ] 3.1 Create `src/lib/data/menuRepository.ts` — the interface
      (`listCategories()`, `listItemsByCategory(categoryId)`) returning domain-shaped
      data.
- [ ] 3.2 Create `src/lib/data/convex/menuRepository.ts` — wraps the existing generated
      Convex client; this is what production uses today.

## 4. SQLite repository implementation (D3, D4)
- [ ] 4.1 Create `src/lib/data/sqlite/menuRepository.ts` — implements the interface
      against the Drizzle schema; deserializes JSON-text columns into domain types.

## 5. Build-time switch (D2)
- [ ] 5.1 Create `src/lib/data/index.ts` — re-exports the active implementation based on
      `import.meta.env.VITE_BACKEND === 'local'`; production build tree-shakes the SQLite
      branch.
- [ ] 5.2 Confirm via production build output that no Drizzle/better-sqlite3 code is
      bundled when `VITE_BACKEND` is unset.

## 6. Local seed (D5)
- [ ] 6.1 Create a local seed script that reads the canonical MENU shape and writes it
      into SQLite (categories + items with `portionGrams`, `size`, etc.).
- [ ] 6.2 Invoke it (`pnpm db:seed` or direct script); verify row counts match the Convex
      seed's item count.

## 7. Wire the read path
- [ ] 7.1 Guest menu page reads through `menuRepository` instead of direct Convex queries.
- [ ] 7.2 TV signage pages read through `menuRepository`.
- [ ] 7.3 Run locally with `VITE_BACKEND=local`: menu + TV render from SQLite, no Convex
      network calls for menu data.
- [ ] 7.4 Run without `VITE_BACKEND=local`: behavior identical to today (Convex path).

## 8. Verify domain layer unchanged
- [ ] 8.1 `src/lib/domain/` imports contain no Convex or Drizzle reference (grep).
- [ ] 8.2 Existing domain vitest tests pass unchanged.

## Dependencies / parallelism
- 1 is prerequisite for all. 2, 3 are independent. 4 depends on 2. 5 depends on 3 and 4.
- 6 depends on 2. 7 depends on 5 and 6. 8 is independent (verification).
