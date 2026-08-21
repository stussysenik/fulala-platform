## Context

Delivery is the last order type and deliberately the last one built. It adds the most moving parts — an address, a courier, a journey, a promise about a time the restaurant does not fully control — for the least immediate margin. Every one of those parts is easier to get right once preorder has already forced slots, capacity, and prepaid orders to be real, because a delivery is just a preorder with two additions: somewhere to go, and someone carrying it. That is the whole difference, and this change keeps it that small on purpose.

The delivery purchase flow reuses the preorder `/order` journey wholesale — items, time selection, pay-before-write, tracker — and adds the pieces preorder does not have: address entry, zone resolution with a refusal stated *before* payment, a server-computed fee and minimum, the `out_for_delivery` handoff state, and a courier assignment from the command center. Nothing here rebuilds the purchase flow; everything here is additive to it.

And like the other order types, this is a **purchase flow**, distinct from the editorial/TV menu surface. The same "every popover, every button state, every status transition must be provisioned and verified individually" discipline applies: the address popover, the zone-refusal state, the fee/minimum disclosure, the tracker's out-for-delivery line, and every command-center courier action each get their own requirement and their own proof, not a shared assumption.

## Goals / Non-Goals

**Goals**
- A delivery purchase flow at `/order` reusing the preorder journey: address entry, zone resolution with refusal before payment, fee and minimum shown before checkout, arrival-time selection (slot picker reused), pay, tracker. `orderType: "delivery"`, always `takeaway`, always prepaid.
- Zones constrain deliverable addresses, each with a fee, a minimum order, and a travel allowance; an address outside every zone is refused before payment with the boundary stated. Fee and minimum are server-computed; a client-supplied fee is rejected.
- `dueAt = promisedAt − zone.travelMinutes`, computed server-side at submit — the kitchen cooks to ready-by, the guest sees arrive-by, and the two differ by exactly the zone allowance.
- A handoff state `out_for_delivery` between `ready` and terminal, delivery-only, carrying courier and departure time; delivered is terminal and timed; a failed delivery is recorded with a reason and stays visible.
- The courier is a named person assigned from the command center — no dispatch algorithm, courier app, or live map. The guest tracker promises a time, not a location.

**Non-Goals**
- Third-party marketplace integrations (Wolt, Bolt Food, Foodora). If the answer to O8 is a platform, this change is replaced, not extended.
- A delivery map or live location. The tracker states the promise; it does not track.
- Mixed order types in one basket. A delivery is a delivery; combining it with dine-in is a second order.
- Deciding O8 (own courier or platform, radius, fee) here. It is a `DECIDE` sitting that changes the spec; do not start until it is written into DECISIONS.md.

## Decisions

### D1 — Reuse the preorder purchase flow; add address + zone + handoff
The delivery branch shares the `/order` purchase skeleton with preorder (items, time, pay-before-write, tracker, runes for cart state, SvelteKit form actions for every step so the flow completes without JS). It adds address entry, zone resolution, the fee/minimum disclosure, and the handoff state. Nothing is rebuilt; the preorder machinery is exercised with delivery-shaped data.

### D2 — Zones are pure and server-only
`zoneFor(address)`, `feeFor(zone)`, `meetsMinimum(basket, zone)` live in pure `src/lib/domain/zones.ts` and are unit-tested red-first — address outside every zone, basket below minimum, overlapping zones resolving deterministically. Zone resolution is decided server-side; a client-supplied fee or zone is rejected as an unknown argument. The delivery fee is a line item the server adds, never a client-supplied number.

### D3 — `dueAt` is the arrive-by minus the travel allowance, server-computed
`dueAt = promisedAt − zone.travelMinutes`, computed at submit. A zone whose allowance would put `dueAt` in the past is refused, naming the earliest possible arrival. The kitchen's ready-by and the guest's arrive-by differ by exactly the zone allowance; the derivation is unit-tested, including the in-the-past boundary.

### D4 — `out_for_delivery` is delivery-only and terminal-state is timed
`out_for_delivery` is added to `ALLOWED_TRANSITIONS`, reachable only from `ready` and only for `delivery`. A dine-in/preorder/retail order entering it throws. Departure, delivery, and failed-delivery are ledger events carrying courier and time. Delivered is terminal; a failed delivery carries a reason and stays visible on the command center, not silently completed.

### D5 — The courier is a named person from the command center
A manager assigns a courier by name from the command center; the name appears on the row and in the ledger events. No location is collected — no map, no tracking. The guest tracker states the promised arrival time and the out-for-delivery state in cs/en/zh.

### D6 — Each interactive element is its own requirement and proof
The address entry popover, the zone-refusal state, the fee/minimum disclosure dialog, the slot picker, the tracker's out-for-delivery line, and each command-center courier action (assign, depart, deliver, fail) each carry their own requirement in the spec and their own verification — a button's enabled/disabled state, a popover's open/close, an optimistic toggle reconciled by the live query. None is assumed from the happy path.

## Risks / Trade-offs

- **O8 is undecided.** Own courier vs. platform, the radius, and the fee change the spec; the spec is written so the choice slots in, but the change must not start until it is decided. If the answer is a platform, this change is replaced.
- **Zone resolution is only as good as the postcode/radius data.** The pure functions are tested; the real address data is a `DEVICE`/operational sitting.
- **The handoff-state proof is lifecycle-level.** `verify-lifecycle.mjs` covers the transitions; a real courier, a real address, and a real delivery are `DEVICE` sittings this change does not close.
- **No live location.** Deliberate (Non-Goals); the guest gets a promise, not a map. Named so it is not a silent omission.

## Migration Plan

1. Confirm O8 in DECISIONS.md; grep-prove the preorder slot/capacity machinery is live and reusable.
2. Pure `zones.ts` + red-first tests; `deliveryZones` table with name, boundary, fee, minimum, travel allowance, active.
3. Order shape: `address`, `promisedAt`, `zoneId`, `courier`, `departedAt`, `deliveredAt`; extend `validateOrderShape` for `delivery`; server-side `dueAt` derivation with the in-the-past refusal.
4. `out_for_delivery` in the state machine; red-first tests for the delivery-only and terminal-timed rules; ledger events for depart/deliver/fail.
5. The `/order` delivery branch: address popover, zone resolution with refusal, fee/minimum disclosure, slot-reusing arrival picker, pay-before-write, tracker with out-for-delivery line; cs/en/zh for every refusal.
6. Command-center delivery rows (address, zone, promised arrival, courier) and assign/depart/deliver/fail actions, role-gated server-side.
7. `check`/`lint`/`test:unit` green; walk one delivery end to end on dev; record what was not proven; update CANON's order-of-work table.

## Open Questions

- **O8 — own courier or platform, radius, fee, minimum.** A `DECIDE` sitting; blocks the start and changes the spec.
- **Zone boundary model.** Postcode list vs. radius from the restaurant — whichever O8 chose; the pure interface is the same.
- **Failed-delivery handling.** Recorded with a reason and kept visible; the refund/retry path is a policy (O7) question, not built here.
- **Travel-allowance edge cases.** A slot so soon that the allowance pushes `dueAt` into the past is refused; the earliest-arrival message is a `DECIDE`-shaped copy point.
