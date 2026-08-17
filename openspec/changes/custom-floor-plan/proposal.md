## Why

A guest scans the code on table 7 and the order must land on table 7. That binding is what
makes dine-in work, and it is the one thing every other ordering channel inherits. Today
the floor plan and tables are seeded by a script (`seedSeating`) — two fixed floors, twelve
fixed tables, fixed positions. A restaurant that renovates, adds a patio, or moves a table
has no way to reflect that except by editing seed code and redeploying.

The user asked for a floor plan the restaurant "can create yourself" — a white-label editor
where the space is drawn once and the tables live on it. This change delivers that editor
and makes the stored floor plan the source of truth that the QR binding, the seating view,
and the guest tracker all read from.

## What Changes

- **NEW `floor-plan` capability** — a canvas editor at `/admin/floor-plan` where a manager
  draws floors, places tables (rectangle / oval / square), sets capacity, repositions by
  drag, and labels. The saved layout is the canonical `floorPlans` + `tables` records.
- **Editor is the writer, seed is the fallback** — `seedSeeding` becomes idempotent
  first-run seeding only: it writes the default layout if and only if no floors exist. Once
  the editor has saved, the seed never overwrites.
- **Live preview mirrors guest reality** — the editor's occupancy state (which tables are
  occupied, which have an open order) is the same data the command center seating view reads,
  so what the manager draws is what the floor staff see.
- **Per-table QR lives on the layout** — each table on the canvas exposes its active QR
  code and a rotate action, bridging to the `rotating-qr-codes` change. The binding is
  visual: you see the table, you manage its code.
- **White-label ready** — the editor stores colors, labels, and a venue name per floor
  plan. No Fulala branding is baked into the data model; the surface reads these tokens.

## Impact

- Affected specs: `floor-plan` (new), `seating` (modified)
- Affected code: new `src/routes/admin/floor-plan/+page.svelte` (the editor), new
  `src/lib/floor-plan/` (geometry + layout pure functions), `convex/floorPlans.ts`,
  `convex/tables.ts` (migrate from seed-owned to editor-owned writes, idempotency guard).
- Depends on: existing `floorPlans` / `tables` schema and `seedSeating` (which this
  modifies to be editor-aware).
- Blocks: `rotating-qr-codes` (QR management reads table positions from the editor's data),
  `unified-guest-ordering` (the guest tracker shows a floor plan drawn here).
- Out of scope: table-side service flows, reservations UI (that is `reserve-and-prepay`).
