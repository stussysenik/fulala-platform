## Why

Delivery is the last order type and deliberately the last one built. It adds the most moving
parts — an address, a courier, a journey, and a promise about a time the restaurant does not
fully control — for the least immediate margin, and every one of those parts is easier to get
right once preorder has already forced slots, capacity, and prepaid orders to be real.

By the time this opens, almost all of it exists. A delivery is a preorder with two additions:
somewhere to go, and someone carrying it. That is the whole difference, and this change keeps
it that small on purpose.

## What Changes

- **NEW `delivery`** — `orderType: "delivery"`, always `fulfilment: "takeaway"`, always
  prepaid. The guest supplies an address and a phone; the promised arrival time is what they
  choose, and `dueAt` is that time minus the travel allowance, so the kitchen still cooks to
  a "ready by" moment like every other order.
- **Zone and radius** — deliverable addresses are constrained to configured zones, each with
  its own fee, minimum order, and travel allowance. An address outside every zone is refused
  before the guest reaches payment, with the boundary stated.
- **A handoff state** — between `ready` and terminal, a delivery is `out_for_delivery`,
  carrying who took it and when. Delivered is the terminal state, recorded with a time.
- **Courier is a role, not a system** — a named person on the order, assigned from the
  command center. No dispatch algorithm, no courier app, no live map. Those are a business
  decision away and none of them is needed to deliver dinner.
- **The guest's tracker gains one line** — out for delivery, with the promised time. Not a
  map.

## Impact

- Affected specs: `delivery` (new), `order-orchestration`, `command-center`
- Affected code: `convex/schema.ts` (address, zone, courier fields), `convex/orders.ts`,
  new `convex/zones.ts`, `src/lib/domain/orderStateMachine.ts` (the handoff state), the
  `/order` guest flow, the command center
- Depends on: `establish-order-types`, `build-command-center`, `open-preorder-pickup` — the
  slot, capacity, and prepaid machinery is reused wholesale, not rebuilt
- Blocked on: O8 — own courier or a platform, the radius, and the fee. This is a business
  decision and it changes the spec. Do not start until it is written into `docs/DECISIONS.md`.
- Out of scope: third-party marketplace integrations (Wolt, Bolt Food, Foodora). If the
  answer to O8 is a platform, this change is replaced by a different one, not extended.
