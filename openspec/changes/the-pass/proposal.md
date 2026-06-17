## Why

For the Friday test-drive the restaurant needs a kitchen/service view: orders
placed via QR must reach the people making them, who advance each ticket and
have that progress reflected everywhere in real time. The vision ("The Pass") is
a brigade where every slug is a `/service` — a constrained, flavored view tuned
to one station — with simple handover and feedback at every step.

The canonical backend already models the order lifecycle (`@fulala/domain` order
machine + `orders.transitionOrder`), but nothing surfaced a live board, and
`orders.listBoard` returned neither line items nor `served`-state orders.

## What Changes

- **NEW** `orders.serviceBoard` query: every active order (`submitted` →
  `served`) with its line items + table name, oldest first. One reactive
  subscription feeds the whole brigade.
- **NEW** station registry (`web-site/lib/service/stations.ts`): config-only
  definition of each station's flavor — which statuses it watches and the single
  legal forward action per status (mirrors the domain order machine).
- **NEW** `/service/[slug]` page: a data-driven KDS. The slug selects the
  station; the page filters the one live board to that station's statuses and
  renders tickets (order #, table, items, total) with a status-matched advance
  button and a station switcher (role change). Tapping calls
  `orders.transitionOrder` with the ticket's `stateVersion` (optimistic
  concurrency); because the board is reactive, every other station sees the
  change instantly.

Stations shipped: `kitchen` (submitted→confirmed→preparing→ready), `expo`
(ready→served), `floor` (served→completed), `pass` (manager overview).

## Capabilities

### New Capabilities
- `the-pass`: real-time, station-flavored service views over the canonical
  order board, advancing tickets along legal domain transitions.

## Impact

- **Code**: kernel `orders.ts` (+`serviceBoard`); web-site
  `lib/service/stations.ts`, `routes/service/[slug]/+page.svelte`.
- **Data**: read + transition over existing `orders`/`orderItems`; no schema
  change. Per-line station routing (drinks→bar vs food→kitchen) is deferred —
  it needs a per-item `station` + per-item status, a follow-up change.
- **Deployment**: localhost-only, no deploy.
- **Relationship**: pairs with `self-order-experience` (places orders) and
  `production-ready-commerce` (settlement). `served → completed` requires the
  order to be settled (domain guard), so the floor close-out depends on payment
  (Stripe test) or a recorded pay-at-counter.
- **Risk**: low — additive query + new routes over a proven order machine.
