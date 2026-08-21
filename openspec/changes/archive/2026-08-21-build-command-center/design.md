## Context

`/admin` is a set of tool pages — menu, tables, QR codes, board, history — each answering one question about one thing. Nobody can answer "what is happening right now?" without visiting three of them and holding the fourth in their head. That is survivable while one order type exists and every order is due immediately. It stops being survivable the moment a preorder for 18:30, a courier waiting on a delivery, and a guest at table 7 all need attention in the same minute.

`establish-order-types` gave every order `orderType`, `fulfilment`, and `dueAt`, and made the board sort by `dueAt`. The command center is the single screen that reads those fields across all four types at once. The data is already there; the board query (`orders.boardQuery`) already ships every open order with its type, due time, urgency, total, and derived payment state in two indexed reads and zero joins. What is missing is the surface.

The rendering stack is already in place to build it natively: Svelte 5 runes over a live Convex query (`useAdminQuery` is the reading counterpart of the existing `useAdminMutation`), `animate:flip` for row movement, a native `<dialog>` for confirmation, CSS grid for lanes, and `replaceState` for shareable filters. No store library, no modal library, no table library — the Svelte-showcase law (D16) is the point, not a constraint.

## Goals / Non-Goals

**Goals**
- One live view of every open order across every type at `/admin`: one row per order (number, type, due time with overdue treatment, state, destination, total, payment state, legal actions), one lane per lifecycle state, sorted by `dueAt` within a lane.
- Actions issued from the row without leaving the screen — advance, ready, serve, hand off, mark paid, cancel — role-gated server-side, optimistic in the UI and reconciled by the live query.
- Urgency readable without reading times: later / soon / now / overdue, with overdue rising to the top of its lane and distinguishable without relying on colour alone.
- A day strip derived from the same query: open, overdue, due-within-the-hour, settled, outstanding.
- Filters that narrow and state themselves (and the count they exclude); nothing hides silently.

**Non-Goals**
- History and trends. `/admin/history` already exists and stays.
- SvelteKit form actions for board actions. The admin layout is `ssr = false` and the login page needs JS, so a no-JS staff member can never reach `/admin` to post the form — the unenhanced path would be scaffolding for a user who cannot exist (D23). Each action is a role-gated mutation, optimistic, reconciled by the live query. The progressive-enhancement law bites on the guest path, which is public and SSR'd.
- A "mine" filter. `customerOrders` carries no staff owner, so the filter has no field to read — a schema gap, named not built.

## Decisions

### D1 — One query, one source, one band function shared by server and client
`orders.boardQuery` ships every open row already banded (`urgency` derived from `promisedAt` → `urgencyOf`). The client re-bands every tick through the *same* pure functions, so a row goes overdue the second it does in the world, not when the next server update lands — and the two cannot drift apart, only be a tick apart. The day strip is derived from the same rows in the same result; strip and board literally cannot disagree.

### D2 — Urgency is `promisedAt`, not `dueAt`, for walk-ins
A dine-in order is due the moment it is typed (`dueAt === createdAt`, D15), so read literally every walk-in is born overdue. `promisedAt(dueAt, createdAt, leadMinutes)` says what the guest actually expects — an as-soon-as-possible order is late only once it has exceeded the kitchen's own window; a timed order is returned untouched. It branches on the shape of the two timestamps, not on `orderType`. The board still sorts by `dueAt`; only the band changes.

### D3 — `legalActions(order, role)` is the single authority on what a row offers
A pure function returns exactly the actions legal from that order's current state and the acting user's role; no action name appears in a component. The role model lives here and `convex/auth.ts` re-exports it, so the board's render and the server's `requireRole` cannot disagree about who may cancel. Forward move comes from `nextStatus`, which walks past skipped states; cancellation is asked (`canTransitionForType`), never listed.

### D4 — Optimistic, reconciled by the live query
`CommandBoard` holds a `pending` override map keyed by order id; the row moves on the next frame and the entry drops the moment the live query agrees — or the server refusal puts the row back and states the refusal above the lanes. The optimistic path is exercised by hand; the server refusal (the half that protects the restaurant) is proven by `verify-actions.mjs` against the live dev deployment.

### D5 — Filters in the URL, nothing in storage
`typeFilter` is a rune initialised from `?type=` and written back with `replaceState`, so a filtered board is a link. The active filter states itself and the excluded count in a `role="status"` line; a filter that empties the board says so in its own words. No persistence across reloads.

### D6 — Native primitives, no libraries
`<dialog>` + `::backdrop` for confirmation, `aria-pressed` buttons for the filter row, CSS grid with `repeat(auto-fit, minmax(15rem, 1fr))` for lanes, `animate:flip` suppressed under `prefers-reduced-motion`. No runtime dependency added — nothing to record in DECISIONS.md beyond the tier change on `cancelOrder`.

## Risks / Trade-offs

- **The optimistic path is hand-tested, not unit-tested.** The server refusal is proven against the live deployment; the override map and its reconciliation are not driven by a script. Named, not silently green.
- **cs + en only on the new strings.** `translations.ts` has no `zh` locale; adding a third is a sweep of its own, not a line in this task. Every string this unit added is bilingual; the gap is named.
- **Empty and "nothing here" are stated twice.** The whole board's empty state and a lane's empty line share a word; reviewed so they read as two levels of the same condition, not a contradiction.
- **The first version of the sort proof was a bad gate.** Breaking the sort left the fixture green because every overdue row also had the earliest `dueAt`. The discriminating test pairs a walk-in typed 5 minutes ago against a preorder 2 minutes past its promise — `dueAt` alone orders them one way, urgency-first the other.

## Migration Plan

1. `boardQuery` + pure `summariseDay`/`urgency`/`promarrivals` (red-first unit tests) — no new Convex functions beyond the query, which reads existing indexes.
2. `CommandBoard.svelte` over the live query, `animate:flip`, the second-ticking clock, the day strip.
3. `legalActions` + `staffActions.ts`; `OrderRow`/`Lane` render what it returns; optimistic override map.
4. `<dialog>` cancellation with a required reason; role scoping via the re-exported tiers.
5. Filters in the URL; the active-filter announcement.
6. `verify-board.mjs` and `verify-actions.mjs` against `fleet-corgi-5`; `check`/`lint`/`test:unit` green; hand the served URL over — the visual gate is the user's `REVIEW` sitting.

## Open Questions

- **D23 stands.** Board actions are not form actions; the no-JS staff path is impossible. Reopen only if the admin surface is ever made server-rendered with a cookie session.
- **"Mine" filter.** No staff-owner field exists; building it is a schema change, not a filter. Named as a follow-up.
- **zh locale.** Still absent from `translations.ts`. A third UI language is its own change.
