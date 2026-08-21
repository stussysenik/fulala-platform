## Context

A guest who knows they want dumplings at 18:30 today has one option: turn up, sit, order, and wait like everyone else. The restaurant learns about that demand at 18:30 — the least useful moment possible. Preorder fixes both ends: the guest picks a time, pays, walks in, and the food is there; the kitchen sees the evening's committed demand in the morning and preps against it.

This is the **ordering page as a purchase flow**, and it is separate from the editorial/TV menu *viewing* surface. `/order` is not a menu display with a cart bolted on — it is an in-app-purchase-style journey: choose what, choose when, choose how you'll have it, pay, get a tracker. The menu is read in the service of the purchase; nothing here is signage, and the two surfaces must not be confused.

`establish-order-types` made every order carry `dueAt`, enforce pay-before-prepare for prepaid types, and open the capacity seam — none of which had a real caller. This is the first change that exercises all three. `build-command-center` gave that scheduled order somewhere to be visible and workable. Both are prerequisites; neither builds a guest surface.

The guest order flow already exists for dine-in (`/t/[table]` → menu → cart → pay → tracker), so the preorder branch reuses its purchase skeleton — runes for cart state, the Stripe Payment Element seam, the tracker — and adds the pieces dine-in does not have: a slot picker, a capacity gate, and a prepaid hold. The other two order types (`open-delivery`, `open-retail-freezer`) then reuse the preorder purchase flow wholesale.

## Goals / Non-Goals

**Goals**
- A self-contained preorder purchase flow at `/order`: choose items, choose a slot, choose eat-in or collection, pay, receive a tracker link. `orderType: "preorder"`.
- Slots generated from opening hours, with a cutoff and a per-slot capacity counted in orders and items; a full or cut-off slot is shown as unavailable at the moment the guest looks, not after they pay.
- Prepaid before the kitchen: the order is held until payment settles; the command center shows it scheduled; the KDS admits it only at `dueAt − prepLeadMinutes`.
- Capacity re-checked inside the submit mutation (a race for the last place refuses exactly one, names it, and captures no payment), with the nearest alternatives offered.
- Arrival by daily number or contact name; collection completes as a handover, eat-in binds to a table and continues as a dine-in service. No-show marked after a window, never silently completed.
- Every refusal — full slot, closed day, past cutoff, unavailable item — stated plainly in cs/en/zh naming what to do instead.

**Non-Goals**
- The editorial/TV menu surface. That is signage (`tv-*`); this is a purchase flow (`/order`). They read the same menu data for different purposes and must not share a page.
- Real-time courier tracking or a map. Out of scope for preorder; a delivery map is a delivery concern.
- A preorder placed from a QR at the table. Dine-in is `/t/[table]`; preorder is `/order`, chosen up front.
- Deciding O6 (how far ahead, slot interval) or O7 (cancellation/refund policy) here. Both are `DECIDE` sittings that change the spec; the spec is written so the choice slots in.

## Decisions

### D1 — `/order` chooses the order type up front; the preorder branch is a purchase flow
The guest picks preorder (vs. delivery, retail) before seeing a cart. The preorder branch then runs the purchase journey — items, slot, fulfilment, contact, pay, tracker — runes for cart state, SvelteKit form actions for every step so the flow completes without JS, platform `<dialog>` for confirmation. The menu is read in service of the purchase; this is not the editorial surface.

### D2 — Slots are pure and server-checked
`slotsForDay(hours, interval, cutoff, now)` and `remaining(slot, orders, capacity)` live in pure `src/lib/domain/slots.ts` (no Convex imports) and are unit-tested red-first — closed day, cutoff, capacity in orders and items, the exact cutoff boundary, a DST day. `convex/slots.ts:availableSlots` builds on the pure core counting against existing paid preorders; the slot picker reads it live.

### D3 — Capacity is a re-check inside the submit mutation
The preorder branch of `assertCapacity` re-checks the slot inside the same mutation that writes the order, so two guests racing for the last place produce exactly one success; the loser throws with the slot named and the nearest alternatives in the payload, and no payment is captured. Pricing is recomputed before the claim, so a refusal writes nothing.

### D4 — Pay-before-prepare, held visible on the command center
A preorder is held in `submitted` until payment settles (the `establish-order-types` rule, exercised for the first time). The command center shows it as scheduled from the moment it is paid; the KDS admits it at `dueAt − prepLeadMinutes`. A kitchen user may pull one forward (a ledger event, `dueAt` unchanged). The admission rule is unit-tested at every boundary.

### D5 — Arrival by number or name; two handover paths
Staff find a preorder from the command center by daily number or contact name. `fulfilment: "takeaway"` completes as a handover (one ledger event); `fulfilment: "eat_in"` binds the order to a table and it continues to be served as any dine-in order. A paid preorder past its slot by the no-show window is marked, not silently completed.

### D6 — Guest refusals are readable, translated, and name the alternative
Every refusal is a message in cs/en/zh that states the condition and what to do instead — full slot names the nearest available ones, closed day states it, past cutoff says when ordering opens, unavailable item names it. The slot picker renders full and cut-off slots unavailable with the reason before selection, so a guest never reaches payment only to be refused.

## Risks / Trade-offs

- **The slot race is proven by a unit test, not a load test.** Two concurrent submits for the last place are red-first tested; real-world concurrency at scale is a later, named check.
- **No real card / phone / guest.** Walking a preorder end to end with real payment, a real phone, and a real guest arrival is a `DEVICE`/`PROVISION` sitting, not a unit this change closes.
- **O6 and O7 are undecided.** Slot interval, how far ahead, and the cancellation/refund policy all change the spec; the spec is written so they slot in, but they must be decided before the close.
- **The purchase flow and the editorial surface share menu data but not a page.** The risk is drifting them together; D1 keeps `/order` a purchase journey and `tv-*` signage, reading the same menu for different ends.

## Migration Plan

1. Pure `slots.ts` + red-first tests; settings for hours, closures, interval, capacity, cutoff, lead time in `convex/settings.ts`.
2. `convex/slots.ts:availableSlots`; verify across a normal day, a closed day, a day with one full slot.
3. Preorder branch of `assertCapacity` + the race test; refusal carries nearest alternatives.
4. The `/order` preorder branch: items, slot picker, fulfilment, contact, Stripe pay-before-write, tracker; cs/en/zh for every refusal.
5. KDS admission at lead time; command-center scheduled view; arrival search and both handover paths; no-show marking.
6. `check`/`lint`/`test:unit` green; walk one preorder end to end on dev; record what was not proven; update CANON's order-of-work table.

## Open Questions

- **O6 — how far ahead and the slot interval.** A `DECIDE` sitting; changes the spec, not the code.
- **O7 — cancellation and refund policy for a paid preorder.** Same gate; a policy decision, not an implementation one.
- **Arrival UX for eat-in.** Binding to a table from the command center vs. at a host stand — assumed command-center; confirm in review.
- **No-show window length.** Configured in settings; the value is a `DECIDE`, the mechanism is not.
