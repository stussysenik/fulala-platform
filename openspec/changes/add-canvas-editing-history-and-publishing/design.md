## Context

The canvas builder is decoupled by design: the editor depends on a `DocStore`
port (`store.ts`), all mutations pass through one `commit()` in
`CanvasEditor.svelte`, and rendering already runs through `CanvasRenderer` inside
`LockedMenuPage` — the same locked page the TVs and `/admin/states` use. The
publish pipeline for the older section-composer (`displaySections.ts`) already
demonstrates the exact storage idiom we need: a `siteSettings` map keyed by slug
for draft/published state, plus append-only `displayVersions` rows discriminated
by `kind`. This change leans on all of that rather than inventing new
infrastructure.

## Goals / Non-Goals

**Goals**
- Edit any element in place; never blur the line between shared menu data and
  design-local content.
- Lose nothing: undo/redo for the live edit session, durable versions for the long
  term.
- Stage many designs per screen; flip exactly one live with a single toggle;
  leave every un-migrated screen rendering exactly as it does today.

**Non-Goals**
- Building the *scheduler* UI/cron for timed swaps. We add the data field
  (`activateAt`) and keep the live-selection logic able to honor it, but the
  manual toggle is what ships. (Schedule-ready, not scheduled.)
- A general per-field history for shared `menuItems` beyond what the existing
  `modificationCount` / `lastModifiedAt` already record. Undo of a shared edit is
  a re-edit, not a doc-undo (see Decision 2).
- Multi-user/concurrent-edit conflict resolution. Single-owner assumption holds.

## Decisions

### Decision 1 — Two edit scopes, one inspector, explicit confirm for shared
A `FieldSpec` gains an optional `scope: 'local' | 'shared'` (default `'local'`).
`local` fields mutate the `CanvasDoc` through the existing `setPath`/`commit`
path. `shared` fields (a bound dish's title, price, etc.) call a new editor prop
`onEditMenuItem(menuItemId, patch)` which the route wires to `menu.updateMenuItem`.
The inspector renders shared fields in a visually distinct block with an
"affects every screen" note, and a shared write opens a confirm before it fires.
- *Why:* the user asked for "both, clearly separated." A single inspector with a
  scope flag keeps the declarative `properties.ts` model intact and makes the
  blast radius of each field obvious at the point of editing.
- *Alternative rejected:* a separate "menu data" editor screen — splits the
  mental model and the user explicitly wanted to edit the item from where they
  see it.

### Decision 2 — Undo/redo is a doc-snapshot stack, shared edits excluded
`history.ts` exposes `createHistory(initial)` with `push(doc)`, `undo()`,
`redo()`, `canUndo`, `canRedo` as a Svelte store. The editor pushes on every
`commit()`. Coalescing: a `commit` carries an optional `coalesceKey` (e.g.
`drag:<id>`, `field:<id>.<path>`); consecutive commits with the same key replace
the stack top instead of growing it, so one drag or one burst of typing is one
undo step. Shared `menuItems` edits are **not** on this stack — they are real
backend writes; "undo" there means editing the value back (and Convex already
tracks `modificationCount`).
- *Why:* snapshots are trivially correct for a small doc and make restore/version
  reuse the same shape; command-objects would be more memory-efficient but the doc
  is tiny (a handful of nodes). Excluding shared edits keeps undo from silently
  reaching into global data.
- *Bound:* stack capped (e.g. 100 entries) to keep memory flat.

### Decision 3 — Reuse `displayVersions` (`kind: "canvas"`) for durable history
`convex/canvasDocs.ts` mirrors `displaySections.ts`: `siteSettings["canvas-docs"]`
and `["canvas-docs:draft"]` hold `docId -> CanvasDoc` maps; `publish` validates
with the existing `validateDoc` and appends a `displayVersions` row with
`kind: "canvas"`, per-`docId` dense versioning; `restoreVersion` re-publishes an
old doc as a new version. `/admin/states` filters `displayVersions` by
`kind: "canvas"` to browse them through `LockedMenuPage`.
- *Why:* the table comment already reserves `kind` for exactly this; one history
  surface for the whole platform.

### Decision 4 — `docId` ≠ screen slug; a `display-channels` map binds them
A `CanvasDoc.slug` becomes a stable **design id** (many per screen). A new
`siteSettings["display-channels"]` map holds `screenSlug -> { liveDocId, designIds[], activateAt? }`.
"Toggle live" sets `liveDocId`. The optional `activateAt` (epoch ms) is written
but only honored by a future scheduler; the live resolver prefers an explicit
`liveDocId`.
- *Why:* "several prepared designs per screen, one live" needs identity separate
  from routing. Creating a new screen is adding a channel entry with a fresh
  `screenSlug` — no route file needed if the TV page reads channels generically.
- *Migration:* none. Absent channel entry ⇒ legacy section-config rendering.

### Decision 5 — TV render is fallback-gated
The `(tv-portrait)` page resolves, in order: channel `liveDocId` →
published `CanvasDoc` (render via `CanvasRenderer`) → else published section
config → else `DEFAULT_SECTION_CONFIGS[slug]`. The `isActive` standby check from
`page-settings` wraps all of it, unchanged.
- *Why:* zero risk to live screens; the new path only activates once the owner
  has both built a design and flipped it live.

## Risks / Trade-offs

- **Two history mechanisms** (in-session stack + durable versions) could confuse.
  Mitigation: undo/redo is framed as "while editing"; versions as "checkpoints" —
  distinct affordances, distinct words in the UI.
- **Shared edits bypass undo.** Accepted and made safe via explicit confirm +
  clear labeling; the alternative (snapshotting global menu data into the doc
  stack) would let a local undo silently revert a menu-wide change.
- **Generic TV page reading channels** may need a catch-all route for brand-new
  slugs. If a new screen needs its own URL, a `[screen]` dynamic route under
  `(tv-portrait)` is the follow-up; the three known slugs work without it.

## Migration Plan

1. Land `history.ts` + editor undo/redo (no backend; self-contained, verifiable
   in `/canvas-demo`).
2. Land scope-aware inline editing (`properties.ts` + inspector + `onEditMenuItem`).
3. Land `convex/canvasDocs.ts` + a `ConvexDocStore` adapter; wire the editor route.
4. Land the `display-channels` library/toggle UI under `/admin`.
5. Land the fallback-gated TV render + `/admin/states` canvas tab.
Each step is independently verifiable on localhost before the next.

## Open Questions

- Do brand-new screens need their own TV URLs now, or is editing the three known
  slugs + a generic preview enough for v1? (Assumed: known slugs first.)
- Should "discard draft" be offered per design, or is restore-from-version
  sufficient? (Assumed: restore-from-version covers it for v1.)
