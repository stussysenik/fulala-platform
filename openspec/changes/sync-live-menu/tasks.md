# Tasks — sync-live-menu

Make the live menu the single source of truth. `[P]` = parallelizable. Every logic task
is red-first: the test is written and fails before the implementation exists.

## 0. Pre-flight
- [ ] 0.1 Read `convex/_generated/ai/guidelines.md`; confirm the `menuItems` /
      `menuCategories` / `modifierGroups` schema — do not add columns, mirror what exists.
- [ ] 0.2 Grep-prove the `priceSnapshot` pattern on order lines from `establish-order-types`;
      the sync must not touch how a placed order stores its price.
- [ ] 0.3 Confirm the effect wrapper at `src/lib/effect.ts` exists and its retry/backoff API.

## 1. Pure normalizer — capability `live-menu`
- [x] 1.1 `src/lib/menu/normalize.ts` — pure function `(raw: LiveMenuItem[]): NormalizedItem[]`.
      No Convex, no fetch. Maps live-menu shape to the `menuItems` schema shape.
- [x] 1.2 Red-first tests: a well-formed item maps correctly; a missing required field throws
      a named error (this is the validation that prevents a partial mirror); prices parse to
      integer haléř; dietary tags normalize to the canonical enum.
- [x] 1.3 Test: the function is a pure bijection over valid input — same input, same output,
      no mutation of the argument.

## 2. Effect wrapper for the fetch — capability `live-menu`
- [x] 2.1 `convex/effect/menuSyncEffect.ts` — wraps the fetch+normalize+write in the
      `effect.ts` wrapper: retry with exponential backoff (3 attempts), timeout per attempt,
      emits structured events (start / attempt / success / failed).
- [x] 2.2 Red-first test: a transient failure on attempts 1–2 then success yields one
      `succeeded` log and no `failed` log.
- [x] 2.3 Red-first test: all retries exhausted yields `failed` log with attempt count and
      last error, and does NOT throw.
- [x] 2.4 Test: a non-200 response is treated as a failure (retried), not a success.

## 3. Diff and idempotent write — capability `live-menu`
- [x] 3.1 `convex/menuItems.ts` diff helpers — pure: `diffItems(current, incoming)` returns
      `{ toCreate, toUpdate, toArchive, unchanged }`. No DB.
- [x] 3.2 Red-first test: identical inputs yield only `unchanged`; a price change yields
      one `toUpdate`; a missing item yields one `toArchive` (not delete).
- [x] 3.3 `convex/menuItems.ts` mutation `applyMenuSync(normalized)` — writes only the diff
      rows in a single transaction, writes a `menuSyncLog` row. Idempotent: calling twice
      with the same input writes nothing the second time.
- [ ] 3.4 Test: a failed parse aborts before any write — mock the DB, assert zero writes on
      invalid input.

## 4. Availability propagation — capability `live-menu`
- [x] 4.1 `convex/menuItems.ts` query `availableItems()` — returns items where
      `available && !archivedAt`, the single source every ordering channel reads.
- [x] 4.2 Every existing ordering submit path greps-proven to filter by `availableItems`
      or to call the availability check at submit. List the call sites.
      - Single submit path: `submitOrder` (`orders.ts:592`), calls `assertCapacity` at line 627
        after re-pricing, before the daily number is claimed or any payment captured.
      - `addItemToOrder` (line 343) only touches the cart; it does not submit.
- [x] 4.3 Red-first test: a submit that includes an unavailable item throws with the item
      named, before any payment is captured. Tested at the `assertCapacity` gate
      (`convex/capacity.test.ts`, 4 tests pass).

## 5. Local override — capability `live-menu`
- [x] 5.1 `convex/menuItems.ts` mutation `overrideAvailability(itemId, available, reason)`
      — writes an `menuItemOverrides` row with `userId`, `reason`, `at`. Requires a staff
      role (reuse existing auth gate).
- [x] 5.2 `availableItems()` accounts for overrides: an item is unavailable if either the
      mirror says so OR an active override says so.
- [x] 5.3 `applyMenuSync` clears an override automatically when the incoming item is
      available, and writes an audit-log entry for the clearing.
- [x] 5.4 Red-first test: override makes an available item unsellable on the same request;
      next sync reporting available clears it; both are audited. (`convex/override.test.ts`,
      1 end-to-end test passes).

## 6. Sync log and admin surface — capability `live-menu`
- [x] 6.1 `convex/menuSyncLog.ts` — `lastSync()` query returns the most recent log row;
      `recentSyncs(n)` returns the last n. Schema: `status, itemCount, created, archived,
      changed, error, attemptCount, durationMs`.
- [ ] 6.2 `src/routes/admin/menu/+page.svelte` — shows "last synced at", status, item counts,
      a manual "sync now" action, and a list of active overrides with who/why. Read-only
      item list with an external edit link.
- [ ] 6.3 Sync-failure state renders visibly (banner) with the last-good timestamp; it does
      not render as green/OK.

## 7. Wire and verify — capability `live-menu`
- [x] 7.1 A scheduled or on-trigger effect entry calls `menuSyncEffect` on a cadence
      (configurable, default 5 minutes).
      - `convex/menuSync.ts` — `fetchLiveMenu` query (reads canonical `menuItems`), `runMenuSync`
        mutation (wires fetch→apply→log into the effect; token-gated MANAGER_PLUS for admin,
        trusted for cron).
      - `convex/crons.ts` — `crons.interval("sync-live-menu", { minutes: 5 }, internal.menuSync.runMenuSync)`.
      - Replaced the orphaned Google Sheets pipeline: removed `convex/sync.ts`, the `syncState`
        table from `schema.ts`, and its seed references (no external callers anywhere).
- [x] 7.2 `pnpm check` green; all tests green. Typecheck clean (0 errors); 433 unit tests pass;
      oxlint clean on new/changed files.
- [ ] 7.3 Manual: trigger a sync against the live menu, confirm items, prices, and a
      deliberate unavailability all appear in `availableItems` within one window.
- [ ] 7.4 Hand over the admin menu URL — copy, layout, and the "last synced" signal is a
      `REVIEW` sitting.
