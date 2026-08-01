## Why

The three TV screens (`/tv-noodles`, `/tv-dumplings`, `/tv-info`) are hardcoded in
two places: as physical SvelteKit route files on disk (`tv-noodles/+page.svelte`
etc.) and as a static `MANAGED_PAGES` array in `/admin/displays`. Creating a fourth
screen requires a code deploy. Renaming a screen requires a code deploy. The owner
has zero ownership — every structural change goes through a developer.

The infrastructure to fix this already exists and is largely deployed:
`displayChannels.ts` already has `createScreen`, `addDesignToScreen`, `setLiveDoc`.
`displaySections.ts` already has the draft/publish/version pipeline per slug.
`SectionComposer` already handles full section editing per slug. The only missing
pieces are a dynamic SvelteKit route that renders any slug, a Convex screen registry
that replaces the hardcoded array, and a "New screen" UI that wires them together.

## What Changes

- **NEW** `(tv-portrait)/[slug]/+page.svelte` — a single dynamic route that
  replaces the three hardcoded page files. Reads `$page.params.slug`, looks up
  the published section config (or canvas live doc) for that slug, and renders
  through the existing `SectionRenderer` / `CanvasRenderer` / `LockedMenuPage`
  stack. The three hardcoded route directories are deleted.

- **NEW** Screen registry in Convex — `siteSettings["screen-registry"]` stores a
  map of `slug → { title, subtitle, defaultCategory }`. New Convex queries:
  `getScreens` (all screens + their metadata) and `getScreen` (single). New
  mutations: `registerScreen` (idempotent upsert with metadata, also calls
  `createScreen` in channels) and `updateScreenMeta` (rename/subtitle). Existing
  three screens are bootstrapped via a one-time seed mutation.

- **MODIFIED** `/admin/displays/+page.svelte` — `MANAGED_PAGES` array is replaced
  by a live `getScreens` query. All existing controls (toggles, section composer,
  display on/off) remain but are now driven by Convex data. TV-only screens
  (`slug.startsWith('tv-')`) keep the master switch; this logic becomes
  `screen.isTvScreen` from the registry.

- **NEW** "New screen" flow in `/admin/displays` — a small inline form (slug +
  title + default category picker) that calls `registerScreen` +
  `displaySections.saveDraft` with a generated default section config. The new
  screen appears in the admin list and is immediately routable at `/<slug>` with
  no deploy.

- **NEW** Screen archive — a per-card "Archive" action that sets
  `isActive: false` in page-settings (same standby path as "Display off") and
  marks the registry entry as archived so it drops out of the main list into a
  collapsed "Archived" section. Archived screens still serve if someone opens the
  URL — they just show standby.

## Capabilities

### Replaced
- `static-tv-routes` → **`dynamic-tv-routing`**: any slug registered in Convex
  is instantly routable on the TV without touching code or redeploying.

### New
- `screen-registry`: create, label, and archive TV screens from `/admin/displays`.
  The registry is the single source of truth; no code array is ever edited again.
- `screen-creation`: owner fills a form (slug + title + default category), hits
  Create — the screen exists in Convex, shows in admin, and `/tv-<slug>` loads
  immediately.

## Impact

- **Code**: Delete `(tv-portrait)/tv-noodles/`, `tv-dumplings/`, `tv-info/`
  directories; add `(tv-portrait)/[slug]/+page.svelte`. Add
  `convex/screenRegistry.ts`. Modify `/admin/displays/+page.svelte`.
  No changes to `LockedMenuPage`, `SectionRenderer`, `autofit`, or any section
  component.
- **Data**: New `siteSettings["screen-registry"]` key. Three bootstrap rows
  written via a seed mutation that must be run once against the dev deployment.
  No changes to existing `siteSettings["page-settings"]` or
  `siteSettings["section-config"]` keys — slugs are unchanged.
- **URLs**: `/tv-noodles`, `/tv-dumplings`, `/tv-info` resolve identically before
  and after (same slugs, same data, same rendering stack — just served by
  `[slug]` instead of hardcoded files).
- **Risk**: Dynamic route is purely additive. The rendering stack is unchanged;
  the new route is just a different way to arrive at the same `SectionRenderer`
  call. The only irreversible action is deleting the three hardcoded files — do
  this last, after verifying the dynamic route serves all three slugs correctly.
