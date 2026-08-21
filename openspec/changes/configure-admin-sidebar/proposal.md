# Proposal — Configure Admin Sidebar

The admin sidebar navigation is currently hardcoded in `AdminSidebar.svelte` — groups,
items, and their order are a `const` array. This change makes that order configurable and
per-item visibility togglable, persisted in Convex so it survives refresh and is shared
across staff sessions.

## What changes

1. **New `sidebarConfig` Convex table** — stores the custom order (group keys + item keys
   in order) and hidden-item set. Singleton doc keyed by a constant so there is exactly one
   configuration.
2. **New `convex/sidebarConfig.ts`** — `get` (returns current config or null), `save`
   (upserts order + hidden set, `MANAGER_PLUS`), `reset` (deletes the doc, `MANAGER_PLUS`).
3. **New `/admin/appearance` page** — configuration surface with live preview, drag-to-
   reorder, visibility toggles, save/cancel/reset. Svelte 5 native: no drag library (use
   up/down buttons + keyboard, or `animate:` FLIP — no new dependency).
4. **`AdminSidebar.svelte`** — reads config from Convex; falls back to hardcoded default
   when none saved.
5. **New nav item** in the sidebar (Overview group) linking to `/admin/appearance`.

## What does not change

- No new runtime dependency. Reorder is up/down buttons (or pointer-based FLIP animation,
  native Svelte). No `sortablejs`, no `dnd-kit`.
- Default order is unchanged until an administrator explicitly saves a custom one.
- Route gating stays on the existing `requireRole` mechanism (`MANAGER_PLUS`).

## Why now

A staff surface that cannot be tailored to a restaurant's actual workflow forces workarounds
("we never use Quests so we ignore that link"). Reordering is the first of several
configuration surfaces (menu display order, board columns) and establishes the pattern:
singleton Convex doc, `MANAGER_PLUS` gate, live preview, explicit save.
