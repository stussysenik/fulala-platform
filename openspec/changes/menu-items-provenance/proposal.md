## Why

The owner needs to manage `menu.fulala.cz` from a single surface AND have proof
of every change: what the text/price/image was at any past point, who changed
it, and the ability to roll back. The legacy `/admin/menu` page edits items but
keeps no replayable history, and it calls `menu.createMenuItem` /
`updateMenuItem` names that don't exist on the canonical backend (so writes fail
against the kernel). There was no audit trail at all on the canonical backend.

This change adds a versioned management surface at `/menu-items` and the
provenance log that backs it, all on the canonical kernel.

## What Changes

- **NEW** `menuItemRevisions` table on the kernel: append-only, one full snapshot
  per change, with `changedFields`, `restoredFrom`, `editor`, monotonic
  `revision`. Never updated or deleted — tamper-evident.
- **NEW** `menuAdmin` module: `createMenuItem`, `updateMenuItem`,
  `toggleAvailability`, `deleteMenuItem`, `setItemImage`, `restoreMenuItem`.
  Every write funnels through one `recordRevision` choke point (computes the
  next revision number + field-level diff). A restore re-applies a snapshot AND
  appends a new `restored` revision — the log only grows.
- **NEW** `provenance` module: `getItemHistory` (each snapshot's image resolved
  to a URL so a past version renders faithfully), `getRecentChanges`,
  `getItemRevisionMeta`.
- **NEW** `menu.getCategories` + `menu.getMenuItems` on the kernel (name-aligned)
  so `menu.fulala.cz`'s subscription set resolves and the standard-list / order
  menu stops looping the sync socket.
- **NEW** `/menu-items` page (web-menu): all items grouped by category with
  thumbnails; inline availability toggle, edit (text/price), add item; a
  per-item History drawer (timeline + field chips + snapshot preview + Restore).
- **NEW** `WipBadge` component; image upload + options editing are flagged WIP.
- **MODIFIED** `defaultTheme.display.showImages = true` and `DimSumGrid` /
  `TraditionalChineseGrid` render thumbnails (images everywhere).

## Capabilities

### New Capabilities
- `menu-provenance`: append-only versioning of every menu item with
  time-travel + restore, plus the management surface that drives it.

## Impact

- **Code**: kernel `schema.ts` (+`menuItemRevisions`), `menu.ts`
  (+getCategories/getMenuItems), new `menuAdmin.ts` + `provenance.ts`; web-menu
  `/menu-items` route, `MenuItemHistory.svelte`, `WipBadge.svelte`, theme +
  two layout components.
- **Data**: local/dev Convex only (`anonymous:anonymous-agent`). Additive table;
  no migration of existing rows. Pre-provenance items get their first revision
  on their first edit (baseline back-fill is a possible later refinement).
- **Deployment**: localhost-only, no deploy. Owner validates in-browser.
- **Risk**: low — additive schema + new modules; the legacy `/admin/menu` is
  untouched and still available via a "Full editor" link.
