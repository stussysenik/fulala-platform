## Why

A guest's dine-in journey — scan the QR on a table, order, pay, and have the order land on the staff board as paid — is code-complete on the backend and in the frontend, but nothing in that loop has been run end-to-end this session, and the one piece of table management a waiter actually needs (placing each table at its real spot on the floor plan) doesn't exist at all. The restaurant can't go live on QR ordering until the whole loop is proven to work and staff can lay out their actual room.

## What Changes

The change has two parts. **Part A is pure verification** (no new product code — proof the existing plumbing works). **Part B is the build.**

**Part A — Verify the existing QR → order → pay → board loop end-to-end:**

- Unlock git-crypt and boot `convex dev` + `vite dev` against a dev deployment with **no** live Stripe key.
- Flip the ordering kill switch on (`settings.updateOrderingEnabled` — it ships `false`).
- Drive the real loop: seed floors/tables → generate a per-table QR → scan it (`/t/[token]`) → order on `/order` → **pay with `paymentState.testPay`** (the no-money seam; refuses if a live key is set) → confirm the paid badge on the live tracker **and** `paymentStatus: "paid"` on the command-center board queues.
- Report honestly: if `convex dev` can't run here (network/auth), hand off the exact commands instead of claiming success.

**Part B — Build the floor-plan editor (the new capability):**

- Add a native-Svelte pointer-event floor-plan canvas (no drag library — D16 showcase law) to the seating page, behind a toggle that keeps the existing QR card grid (used for print) working.
- Tables render as their real shape (round/square/rectangle) at their stored `position {x,y,width,height}` with `rotation`, on a per-floor stage sized to `floor.width × height`.
- Drag-to-move (clamped to floor bounds), corner-resize handles, rotation handle — each persists via the existing `tables.updateTable` mutation on release.
- Selection panel edits label / capacity / shape / rotation numerically; add-table drops a new table on the floor; delete.
- Extracted into a new `FloorPlanEditor.svelte` component mounted by `seats/+page.svelte`, so neither file balloons past ~100 LOC.

**BREAKING:** none. Part B is purely additive; `updateTable` already accepts all the persisted fields. Part A changes no code.

## Capabilities

### New Capabilities

- `floor-plan-editor`: staff lay out a restaurant's real room — position, resize, rotate, and shape each table on a per-floor canvas; changes persist and feed the QR/ordering surfaces that already key on `tables`.
- `qr-ordering-verification`: the proven (not claimed) end-to-end dine-in loop — scan → order → testPay → paid on tracker and board. Captured as a repeatable verification procedure, not new product code.

### Modified Capabilities

- (none — no existing spec-level behavior changes; `tables`, `qrCodes`, `orders`, and `paymentState` APIs are reused as-is)

## Impact

- `apps/web-menu/src/lib/components/admin/FloorPlanEditor.svelte` (new) — the canvas component.
- `apps/web-menu/src/routes/admin/seating/+page.svelte` (modified) — add floor-plan toggle + mount the editor; QR card grid retained for print.
- `apps/web-menu/src/lib/i18n/strings/*.ts` (modified) — a handful of new strings (rotate, resize, add table, etc.).
- No backend changes: `tables.updateTable`, `qrCodes.*`, `seating.openSessionFromScan`, `orders.*`, and `paymentState.testPay` already exist and are deployed (confirmed via `convex/_generated/api.d.ts`).
- Verification runs against the dev deployment (`fleet-corgi-5`); must not touch prod `cheery-setter-27`.
