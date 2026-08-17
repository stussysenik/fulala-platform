## Why

Every ordering surface in Fulala — QR dine-in, preorder, delivery, retail — reads menu items,
prices, categories, and availability from the Convex `menuItems` table. Today that table is
populated by hand or by seed scripts, and it drifts from the menu the customer actually sees
at `menu.fulala.cz`. A price changed on the live menu is not reflected in the order flow; an
item that sold out online can still be ordered at a table. The product the user asked for —
"everything synced, real data, no dummy data" — is impossible while the menu is a copy.

This change makes the live menu the **single source of truth** and builds the sync pipeline
that keeps the order-flow menu faithful to it. It is the foundation the three ordering
changes (`open-preorder-pickup`, `open-delivery`, `open-retail-freezer`) and the unified
shell (`unified-guest-ordering`) all depend on: none of them can promise real data until
this does.

## What Changes

- **NEW `live-menu` capability** — a sync pipeline that pulls the canonical menu from
  `menu.fulala.cz`, normalizes it into the existing `menuItems` / `menuCategories` /
  `modifierGroups` schema, and writes it idempotently. The live menu is authoritative; the
  Convex table is a read-optimized mirror.
- **Availability is live** — an item marked unavailable on the live menu is surfaced as
  unavailable on every ordering channel within one sync window. No channel can sell what
  the kitchen is not offering.
- **Price is single-source** — prices live on the live menu only. The order flow never
  stores a price independently; it reads the current price at order time and freezes it on
  the order line (the existing `priceSnapshot` pattern). A price change affects new orders,
  never already-placed ones.
- **Sync is observable** — every sync writes a `menuSyncLog` row with item counts, changes,
  and a status. The command center shows "menu last synced" and surfaces a sync failure.
- **Manual override, audited** — a staff user may mark an item unavailable locally (the
  kitchen just ran out of gyoza) without waiting for a sync. The override is recorded with
  who and why, and it is cleared automatically when the next sync reports the item available
  again.

## Impact

- Affected specs: `live-menu` (new), `menu` (modified)
- Affected code: new `convex/liveMenu.ts` (fetch + normalize + write), new
  `convex/menuSyncLog.ts`, `convex/menuItems.ts` (availability reads), `src/lib/effect.ts`
  (the effect wrapper the sync runs in), a new admin surface under `src/routes/admin/menu/`
  showing sync status and local overrides.
- Depends on: `establish-order-types` (the `priceSnapshot` pattern on order lines) and the
  existing `menuItems` schema, which this extends with one optional field: `archivedAt`
  (soft-archive timestamp for items that leave the live menu).
- Blocks: `unified-guest-ordering`, `open-preorder-pickup`, `open-delivery`,
  `open-retail-freezer` — none of these may promise real-data ordering until the menu is
  authoritative.
- Out of scope: editing the menu from the command center. The live menu is edited where it
  is edited; this change only mirrors it. A future `edit-menu` change is the write path.
