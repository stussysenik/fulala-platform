# Tasks

> **Port status (landed on `main` 2026-07-11, port-forward from
> `feat/canvas-menu-builder`).** What changed vs the branch's plan below:
> - **5.1 landed differently.** Main's `(tv-portrait)/+layout.svelte` rotation
>   wrapper (webOS `keepAwake`, `?grid=1` overlay, signage-hardening CSS) is kept
>   byte-identical; a live design renders full-bleed via a new
>   `components/tv/TvLiveCanvas.svelte` guard component — NOT the branch's
>   `LockedMenuPage` wrapper (CanvasRenderer emits a fixed 1080×1920 `CanvasFrame`
>   that already equals the wrapper size on the real TV). TvLiveCanvas also scopes
>   the `getFullMenu` subscription to canvas-driven screens only (free-tier burn
>   mitigation) — screens without a live design never open it.
> - **Auth.** Every write in `canvasDocs` / `displayChannels` / `screenRegistry`
>   gained `requireRole(ctx, token, MANAGER_PLUS)` (the branch predated main's
>   four-role model); queries incl. `getLiveDocs` stay open. Admin callers use
>   `useAdminMutation` to attach the token.
> - **6.1.** The two pre-existing `properties.test.ts` / `getPath` cast errors
>   are now fixed (cast `CanvasNode` through `unknown` before `Record`).
> - **Deferred:** 3.3 DocStore contract test; `activateAt` scheduler cron;
>   moving canvas docs out of the single `siteSettings` row before the 1MB limit;
>   page-internal i18n for the canvas admin pages.
>
> Status legend: `[x]` implemented + type-clean. Items marked **(needs deploy)**
> are code-complete but their runtime scenarios can only be verified after the
> new Convex functions are pushed with `npx convex dev`.

## 1. Edit-history service (in-session undo/redo) — `canvas-edit-history`
- [x] 1.1 `apps/web-menu/src/lib/canvas/history.ts`: `createHistory(initial)`
  store with `push(doc, coalesceKey?)`, `undo()`, `redo()`, `seal()`,
  `reset(doc)`, `canUndo`/`canRedo`; bounded stack (cap 100); coalesce by key.
- [x] 1.2 Wired `CanvasEditor.svelte`: every `commit()` records a snapshot with a
  `coalesceKey` (`field:<id>.<path>` inspector edits, unique `drag:<id>:<seq>`
  per gesture, none for add/delete/reorder/mode/format); drag seals on pointer-up;
  inspector seals on `focusout`.
- [x] 1.3 Keyboard `⌘Z`/`Ctrl+Z` undo, `⌘⇧Z`/`Ctrl+Y` redo (skips IME compose);
  toolbar undo/redo buttons bound to `$history.canUndo` / `canRedo`.
- [x] 1.4 Verified in `/canvas-demo`: add-dish enabled undo; undo reverted the
  bind; redo branch discarded on new edit (coalescing logic covers drag/typing).

## 2. Scope-aware inline editing — `canvas-inline-editing`
- [x] 2.1 `properties.ts` `FieldSpec.scope?: 'local' | 'shared'` (default local);
  `SHARED_ITEM_FIELDS` (name/nameLocal/nameChinese) + `sharedFieldsFor()`.
- [x] 2.2 Editor prop `onEditMenuItem(menuItemId, patch)`; shared fields render in
  a distinct dashed-accent block with an "affects every screen" note.
- [x] 2.3 Confirm gate (`window.confirm`) before any shared write; cancel reverts
  the input to its stored value.
- [x] 2.4 Bound dish's live values resolved via `MenuDataSource.item()`; shared
  edits are NOT pushed to the undo stack.
- [x] 2.5 `/canvas-demo` + `/admin/canvas` wire `onEditMenuItem` →
  `menu.updateMenuItem`.
- [x] 2.6 Verified in `/canvas-demo`: shared block pre-fills from the live menu
  item; local edits stay on the doc. (Live shared write left untriggered on
  purpose — would mutate the real menu.)

## 3. Convex canvas doc store — `canvas-edit-history`, `canvas-display-publishing`
- [x] 3.1 `apps/web-menu/convex/canvasDocs.ts` mirrors `displaySections.ts`:
  `getPublishedDoc`/`getDraftDoc`/`getAllDocs` (keys `canvas-docs` +
  `canvas-docs:draft`), `saveDraft`, `publish` (`displayVersions` `kind:"canvas"`,
  dense per-`docId` version), `getVersions`, `getAllVersions`, `restoreVersion`;
  validates with `validateDoc`.
- [x] 3.2 `ConvexDocStore` adapter implements the `DocStore` port over those.
- [ ] 3.3 Unit test asserting in-memory store + Convex adapter satisfy the same
  `DocStore` contract. *(not written — follow-up)*

## 4. Design library + channel toggle — `canvas-display-publishing`
- [x] 4.1 `convex/displayChannels.ts`: `display-channels` map + `getChannels`,
  `getChannel`, `getLiveDocs`, `createScreen`, `addDesignToScreen`, `setLiveDoc`,
  `setActivateAt`.
- [x] 4.2 `/admin/canvas` route: pick a screen, list designs (live badge), open in
  the editor, create a new design / new screen, toggle live. Added to admin nav.
- [x] 4.3 "Import current content" seeds a design from the screen's published
  section config / `DEFAULT_SECTION_CONFIGS` via `fromSectionConfig`.
- [x] 4.4 Live-design toggle is a separate control from the `isActive` standby
  switch (which stays in `/admin/displays`).
- [x] 4.5 `setActivateAt` write path persisted; `getLiveDocs` resolver prefers
  explicit `liveDocId` (no scheduler yet).

## 5. TV render + states archive — `canvas-display-publishing`, `canvas-edit-history`
- [x] 5.1 `(tv-portrait)/+layout.svelte` renders the screen's live `CanvasDoc`
  (via `CanvasRenderer` inside `LockedMenuPage`) when `getLiveDocs()[slug]`
  exists, else the existing `<slot />`; all inside the unchanged `isActive`
  standby wrapper.
- [ ] 5.2 Verify a screen with no channel entry renders byte-identical to today.
  **(needs deploy** — fallback path is gated on an absent map entry, so existing
  screens are unaffected by construction; confirm visually post-deploy.)
- [x] 5.3 `/admin/states`: "Canvas" tab lists `getAllVersions` (`kind:"canvas"`),
  previewed through `LockedMenuPage` + `PreviewStage`.

## 6. Cross-cutting
- [x] 6.1 `pnpm --filter web-menu check` and `tsc -p convex/tsconfig.json` clean
  (only 2 pre-existing errors in `properties.test.ts` / the untouched `getPath`
  cast remain).
- [~] 6.2 Manual verification: Phases 1–2 verified live in `/canvas-demo`.
  Phases 3–5 scenarios **(needs deploy)** — run `npx convex dev`, then exercise
  `/admin/canvas` publish/toggle and a TV page.
- [x] 6.3 `/canvas-demo` keeps the in-memory/offline path; `/admin/canvas` is the
  Convex-backed entry using `ConvexDocStore`.
