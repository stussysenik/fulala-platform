# Tasks — menu-items-provenance

> Localhost-only. Kernel = `packages/backend` (3210). Verify in-browser at
> `http://127.0.0.1:5180/menu-items`.

## Phase 1 — Unblock the menu render (socket loop)
- [x] 1.1 `menu.getCategories` — active categories, sorted. (verified via `convex run`)
- [x] 1.2 `menu.getMenuItems` — all items, on-read image URLs, unfiltered. (verified)
- [x] 1.3 Verify `/order` and the standard-list menu render with no `FunctionPathNotFound`.

## Phase 2 — Provenance backend
- [x] 2.1 `menuItemRevisions` table (append-only; revision, changeType, snapshot, changedFields, restoredFrom, editor).
- [x] 2.2 `menuAdmin.recordRevision` choke point (next revision # + field diff).
- [x] 2.3 `createMenuItem` / `updateMenuItem` / `toggleAvailability` / `deleteMenuItem` — each records a revision.
- [x] 2.4 `restoreMenuItem` — re-applies a snapshot + appends a `restored` revision.
- [x] 2.5 `setItemImage` — links an uploaded blob, records the image change.
- [x] 2.6 `provenance.getItemHistory` (images resolved) + `getRecentChanges` + `getItemRevisionMeta`.
- [x] 2.7 Verify the full loop via `convex run`: create → update → restore → delete.

## Phase 3 — Management surface
- [x] 3.1 `/menu-items` route: all items by category with thumbnails.
- [x] 3.2 Inline availability toggle (live), edit (text/price), add item.
- [x] 3.3 `MenuItemHistory` drawer: timeline + change chips + snapshot preview + Restore.
- [x] 3.4 `WipBadge` component; image upload + options editing flagged WIP.
- [x] 3.5 Verify in-browser: 34 items render with photos; toggle writes a revision; history shows it; restore round-trips.

## Phase 4 — Images everywhere
- [x] 4.1 `defaultTheme.display.showImages = true`.
- [x] 4.2 `DimSumGrid` + `TraditionalChineseGrid` render item thumbnails.
- [x] 4.3 Verify `/order` shows item photos.

## Phase 5 — Follow-ups (not in this change)
- [ ] 5.1 Image upload UI (browser → `media.generateUploadUrl` → `menuAdmin.setItemImage`).
- [ ] 5.2 Options / priceTiers editing in the inline editor (today via Full editor).
- [ ] 5.3 Baseline back-fill: seed a `created` revision for pre-provenance items so first edits diff against a real baseline.
- [ ] 5.4 Owner gate: validate the surface end-to-end in a fresh browser.
