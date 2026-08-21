## Why

There is no single place a staff member can stand and see the restaurant. `/admin` is a
set of tool pages — menu, tables, QR codes, board, history — and each answers one question
about one thing. Nobody can answer "what is happening right now?" without visiting three of
them and holding the fourth in their head.

That is survivable while one order type exists and every order is due immediately. It stops
being survivable the moment a preorder for 18:30, a courier waiting on a delivery, and a
guest at table 7 all need attention in the same minute, because their urgency is not
readable from any one page.

The command center is the answer, and it is the product: one screen, every open order
across every type, one lane per state, sorted by when it must be ready. Every existing
staff surface stays — as a rendering of the same data, never a second source.

## What Changes

- **NEW `command-center`** — `/admin` becomes the live board. One row per open order
  carrying: order number, type, due time with an overdue treatment, state, table or address
  or collection, total, payment state, and the actions legal from its current state. Lanes
  by state, ordered by `dueAt` within a lane.
- **Actions in place** — advance, ready, serve, hand off, mark paid, cancel — issued from
  the row without leaving the screen, role-gated server-side, optimistic in the UI and
  reconciled by the live query.
- **Filters, not hiding** — by order type, by state, by "mine". Everything is visible by
  default; a filter narrows, and the screen says when one is active.
- **The day strip** — counts and money for today, derived from the same query: open,
  overdue, due in the next hour, settled, unsettled.
- **MODIFIED `access-control`** — kitchen sees the board only, as today; waiter sees the
  command center scoped to service actions; manager and owner see everything.
- **Native Svelte, deliberately** — the whole board is runes over a live Convex query,
  `<dialog>` for confirmations, CSS grid for lanes, view transitions for row movement, and
  SvelteKit form actions so every action works without JS before it is enhanced.

## Impact

- Affected specs: `command-center` (new), `access-control`
- Affected code: `src/routes/admin/+page.svelte` (becomes the board), `src/routes/admin/+layout.svelte`,
  new `src/lib/components/board/*`, `convex/orders.ts` (one board query), `convex/kds.ts`
- Depends on: `establish-order-types` — the board sorts by `dueAt` and groups by `orderType`,
  neither of which exists before it.
- Does not include: history and trends (`/admin/history` already exists and stays).
