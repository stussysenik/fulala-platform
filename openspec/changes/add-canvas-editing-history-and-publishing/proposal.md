## Why

The canvas menu builder (`apps/web-menu/src/lib/canvas`) can compose a rich TV
page, but three things block it from being the real tool the owner uses to run
the screens:

1. **You cannot directly edit the thing you see.** Selecting a dish card lets
   you re-bind which menu item it points at, but not change that item's title —
   and there is no clear line between editing the *shared* menu item (which
   every screen and the public menu read) and editing a heading that belongs to
   *this design only*. Today every edit is the same flavor, against the doc.

2. **There is no undo.** Every mutation funnels through one `commit()` in
   `CanvasEditor.svelte`, then overwrites the draft. There is no in-editor
   undo/redo and no per-edit history — only a publish-boundary snapshot in
   `displayVersions`. One mis-drag or mis-type is unrecoverable without
   re-publishing an old version.

3. **The builder is disconnected from the TVs.** `/canvas-demo` seeds a throwaway
   doc from a template. You cannot open the design a TV is actually showing
   (`tv-noodles`, `tv-dumplings`, `tv-info`), cannot prepare alternates ahead of
   time, and cannot flip which prepared design is live without hand-editing the
   one config. The existing `isActive` standby switch only blanks a screen to a
   logo; it does not choose *which design* plays.

We are building these now so the owner can sit in the editor, change what they
see (locally or for-real), trust that nothing is ever lost, and stage a set of
designs per screen that they flip live when the moment comes.

## What Changes

- **NEW** Inline editing of any editable, with a hard, visible line between two
  scopes: **shared** edits write the Convex `menuItems` record via
  `menu.updateMenuItem` (propagate to every screen + the public menu) and
  **local** edits write only this design's `CanvasDoc`. The inspector labels
  which scope a field affects; shared edits require an explicit confirm.
- **NEW** An edit-history service (`$lib/canvas/history.ts`) wrapping the editor's
  `commit()` seam: full in-session **undo/redo** (`⌘Z` / `⌘⇧Z`) over every
  editable, with sensible coalescing (a drag or a burst of typing is one step).
- **NEW** Persisted, browsable **version history** for canvas designs, reusing
  the append-only `displayVersions` table with `kind: "canvas"`; restore an old
  version as a new version (history never rewritten). Surfaced in the editor and
  in `/admin/states`.
- **NEW** A **design library + channel** model so each TV screen can hold several
  prepared designs with **exactly one live at a time**. Open an existing screen's
  live design, create new designs (including brand-new screen slugs), save drafts
  that do **not** affect the live screen, and **toggle** which design is live.
  The data model carries an optional future-activation field so scheduled swaps
  can be added later without a migration.
- **NEW** A Convex adapter (`convex/canvasDocs.ts`) implementing the existing
  `DocStore` port over draft/published/version storage, mirroring
  `displaySections.ts`. `/canvas-demo` and a new editor entry are wired to it.
- **MODIFIED** The TV render path: when a screen's channel names a live canvas
  design, the `(tv-portrait)` page renders that `CanvasDoc` through
  `CanvasRenderer` inside the same `LockedMenuPage`; otherwise it falls back to
  today's section-config rendering. The `isActive` standby switch is unchanged
  and stays a separate control.

## Capabilities

### New Capabilities
- `canvas-inline-editing`: Select any element and edit it in place, with an
  explicit shared-vs-local scope distinction and confirmation for shared writes.
- `canvas-edit-history`: In-session undo/redo over every editable plus persisted,
  restorable version history for canvas designs.
- `canvas-display-publishing`: A per-screen library of prepared canvas designs
  with one-live-at-a-time channel selection, draft isolation from live, new-screen
  creation, and a schedule-ready activation model — kept separate from the
  existing standby on/off switch, with a backward-compatible TV render fallback.

## Impact

- **Code**: New `apps/web-menu/src/lib/canvas/history.ts`; new
  `apps/web-menu/convex/canvasDocs.ts`; edits to `CanvasEditor.svelte`,
  `properties.ts`, `canvas-demo/+page.svelte`; new editor route under `/admin`;
  changes to `(tv-portrait)` page(s)/layout and `/admin/states`. No changes to
  `menuItems` / `siteSettings` / `displayVersions` table shapes — the `kind`
  discriminator and key/value `siteSettings` idiom already accommodate this.
- **Data**: New `siteSettings` keys (`canvas-docs`, `canvas-docs:draft`,
  `display-channels`) holding JSON maps; new `displayVersions` rows with
  `kind: "canvas"`. Shared title/price edits mutate existing `menuItems` rows via
  the existing mutation (already tracks `lastModifiedAt` / `modificationCount`).
- **Dependencies**: None added. Pure Svelte 5 + existing Convex client.
- **Deployment / environments**: Localhost-only against the dev Convex
  deployment, consistent with `establish-unified-platform`. No production writes.
- **Risk**: TV render change is gated behind "a live canvas design exists for this
  screen" — every screen with no channel entry renders exactly as today.
  Shared-data edits are the only writes that escape the design sandbox and are
  guarded by an explicit confirm.
