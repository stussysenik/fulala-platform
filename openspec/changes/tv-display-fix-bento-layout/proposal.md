## Why

Three problems block the TV display pages from working reliably as a dev and production tool:

1. **The Convex error handler crashes before it can recover.** `useQuery` in
   `src/lib/convex/index.ts` has an error callback that tries to interpolate the
   Convex function reference as `${query}` in a template literal. Convex function
   references are Proxy objects — coercing them to a string throws "Cannot convert
   object to primitive value". The handler crashes before it calls `set(undefined)`,
   so every failing query freezes its store at `undefined` permanently. The result:
   blank content area on all three TV pages, no visible error, no recovery. This is
   a silent reliability bug that also masks the actual underlying query failure.

2. **The TV item layout is list-only with no layout control.** `TvCategory →
   TvMenuItem` renders items in a single-column `flex-direction: column;
   justify-content: space-evenly` stack. For categories with many items (noodle
   soups, dumplings) this list grows tall and relies entirely on the `autofit`
   scale-down — the page may render at 70–80% scale just to fit. A two-column
   bento grid uses the 1080px canvas width more efficiently: same content, less
   height, better visual density. The owner has no way to switch between styles
   without touching code.

3. **There is no runtime control over visualization style.** The admin panel in
   `/admin/displays` has per-screen toggles for images/Chinese/allergens but no way
   to switch the layout mode. The owner needs a quick dev-level control to flip
   between list and bento per screen and see the change live on the TV without a
   deploy.

## What Changes

- **FIX** `src/lib/convex/index.ts` error handler: replace `${query}` string
  interpolation with passing `query` as a separate argument to `console.error` so
  the handler never throws and always calls `set(undefined)` to keep stores live.

- **NEW** `layout: 'list' | 'bento'` prop on `TvCategory.svelte`. In `'bento'`
  mode `.tv-items` switches to `display: grid; grid-template-columns: repeat(2, 1fr)`
  with `grid-auto-rows: 1fr` so rows share height evenly. `TvMenuItem.svelte` gains
  a `bento` CSS class (when `layout='bento'`) that stacks photo above text
  (`flex-direction: column`) instead of the current side-by-side.

- **NEW** `layout` prop threaded through `MenuCategory.svelte` (receives it as an
  override from `SectionRenderer`) → `TvCategory`. The override mechanism already
  exists — `SectionRenderer` spreads `overrides` on every section component, and
  `tv-noodles/+page.svelte` already builds `overrides` from `pageSettings`. Add
  `layout` to that override map.

- **NEW** Per-screen "List | Bento" pill toggle in `/admin/displays/+page.svelte`
  for each managed TV page. Persisted to Convex `siteSettings["page-settings"]`
  via the existing `updatePageSetting` mutation (adding `layout` to the patch). TV
  pages read `pageSettings.layout ?? 'list'` at runtime via the existing
  `pageSettingsQuery` — no new queries, no schema changes.

## Capabilities

### Fixed
- `convex-query-error-recovery`: The error handler no longer crashes; a failing
  Convex query gracefully stays `undefined` and lets the page fall back to
  defaults instead of freezing blank.

### New
- `tv-bento-layout`: `TvCategory` supports a two-column bento grid mode — photo
  on top, name/price below — constrained within the 1080×1920 canvas with autofit
  as the overflow safety net. No new dependencies.
- `admin-layout-toggle`: `/admin/displays` shows a "List | Bento" control per
  screen. Toggling it writes to Convex and the TV picks it up live via the existing
  websocket subscription.

## Impact

- **Code**: Edit `src/lib/convex/index.ts` (1 line); edit `TvCategory.svelte`
  (new prop + CSS class); edit `TvMenuItem.svelte` (bento CSS class);
  edit `MenuCategory.svelte` (accept + forward `layout`); edit
  `tv-noodles/+page.svelte`, `tv-dumplings/+page.svelte`, `tv-info/+page.svelte`
  (add `layout` to `overrides`); edit `/admin/displays/+page.svelte` (pill toggle).
- **Data**: No schema changes. `layout` is an untyped extra key in the existing
  `siteSettings["page-settings"]` value map — same idiom as `showImages` etc.
- **Dependencies**: None added.
- **Deployment**: The error-handler fix and admin toggle require `npx convex dev`
  running against the dev deployment. No prod writes until the owner explicitly
  deploys.
- **Risk**: Bento mode is additive and opt-in per screen. The `'list'` default
  preserves today's rendering exactly. The error handler fix is a pure improvement
  with no behavioral change when queries succeed.
