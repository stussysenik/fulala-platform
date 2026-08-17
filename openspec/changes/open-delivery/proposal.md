## Why

Delivery is deliberately the last order type built. It adds the most moving parts — an
address, a courier, a journey, and a time promise the restaurant does not fully control —
for the least immediate margin. Every one of those parts is easier to get right once
preorder has already forced slots, capacity, and prepaid orders to be real.

By the time this opens, almost all of it exists. A delivery is a preorder with two additions:
somewhere to go, and someone carrying it. This change keeps it that small on purpose — it
reuses the slot, capacity, and prepaid machinery wholesale.

## What Changes

- **NEW `delivery` capability** — `orderType: "delivery"`, always `takeaway`, always prepaid.
  The guest supplies an address and phone; the promised arrival is what they choose, and
  `dueAt` is that minus the zone's travel allowance so the kitchen still cooks to a
  "ready by" moment.
- **Zone and radius** — deliverable addresses are constrained to configured zones, each with
  its own fee, minimum order, and travel allowance. Zone geometry is pure (point-in-zone);
  the Convex layer loads zones and applies them. An address outside every zone is refused
  before payment with the boundary stated.
- **A handoff state extends the existing order machine** — between `ready` and terminal,
  a delivery is `out_for_delivery`, carrying courier name and departure time. The existing
  `src/lib/domain/orderStateMachine.ts` is EXTENDED with `out_for_delivery` and `failed`,
  gated to `delivery` via the existing `SKIPPED_STATES` mechanism; other types cannot enter
  it. No XState.
- **Courier is a role, not a system** — a named person on the order, assigned from the
  command center. No dispatch algorithm, no courier app, no live map. (O8 is the business
  decision that precedes this.)
- **The guest tracker gains one line** — out for delivery with the promised time. Not a map.

## Impact

- Affected specs: `delivery` (modified), `order-orchestration` (modified — the machine
  gains a state).
- Affected code: `src/lib/domain/zones.ts` (pure point-in-zone — genuinely new), extended
  `src/lib/domain/orderStateMachine.ts` (`out_for_delivery`/`failed`, no XState),
  `convex/zones.ts`, `convex/orders.ts` (delivery branch of capacity + pricing),
  `convex/schema.ts` (address/zone/courier fields), the `/order` delivery flow, the command
  center.
- Depends on: `establish-order-types`, `build-command-center`, `open-preorder-pickup`
  (reuses slots/capacity/prepaid), `sync-live-menu` (real items).
- Blocked on: O8 — own courier vs platform, radius, and fee. A `DECIDE` sitting written
  into `docs/DECISIONS.md` before zone code.
- Out of scope: third-party marketplace integrations (Wolt/Bolt Food/Foodora). If O8
  answers "platform," this change is replaced by a different one.
