## Why

The three signage screens (`/tv-dumplings`, `/tv-noodles`, `/tv-info`) are live on the
restaurant floor and render from a single composable pipeline: a published
`DisplaySectionConfig` per slug, rendered through `SectionRenderer` → section components,
with a draft/publish workflow and per-page display toggles in `/admin/displays`. That
pipeline works — but it has exactly **one** configuration per slug. There is no way to say
"this is the normal menu, but for Valentine's Day show the seasonal variant."

Today the only seasonal variant is Valentine's, and it is wired the hard way that the
architecture was supposed to make unnecessary:

1. **A parallel route group `(tv-valentine)` duplicates the entire page set.** It has its
   own `+layout.svelte` (full rotation wrapper, header, footer, clock, schedule) and three
   `*-valentine/+page.svelte` files — ~400 lines that `(tv-portrait)` already says. The
   valentine pages then read the **same** published config as their base slug and only
   layer decorative styling on top. The content is identical; only the skin differs.
2. **The skin is hardcoded CSS, not data.** Valentine's warm palette, heartbeat animation,
   heart/fortune watermarks, and greeting string are baked into the layout's `<style>` block
   and the page's decorative SVGs. Adding another season (Easter, Christmas, summer,
   Mid-Autumn…) means copying the route group again and restating the whole layout — the
   opposite of the "pages are just config" rule the composable pipeline was built on.
3. **Holiday *decor* already exists but is decoupled from the screen content.** `holidays.ts`
   + `getHolidayPrefs` drive a tiny accent swap + emoji in the header. That's a cosmetic
   hint, not a season: it can't swap the menu content, change the greeting, or show a
   different section composition. Seasons and holidays are the same *idea* (a time-bounded
   alternate presentation) at two different levels, with no shared model.
4. **The admin has no season surface.** Staff can compose sections and publish them, toggle
   per-screen images/Chinese/allergens, and switch a screen on/off — but there is no place
   to say "tv-dumplings should show the Valentine composition from Feb 10–16" or "preview
   the Christmas skin." The only way to season a screen today is a developer copying a route
   group and redeploying.

The owner asked for the TV system generalized: a **normal/proceeding** menu plus
**seasonal** variants, editable from the one consolidated `/admin`, with both localhosts
routing to the same admin. The composable pipeline already separates *content* (section
config) from *presentation* (section components) from *page chrome* (layout). A season is
the missing fourth axis: a time-bounded override that can swap the content composition,
the skin, or both — for one screen or all of them — without copying routes.

## What Changes

- **NEW `tv-signages-seasons` capability** — the TV screens gain a first-class "season"
  concept layered cleanly onto the existing pipeline, not a parallel route group:
  - **Season model (pure domain).** A `Season` is a named, time-bounded variant with an
    optional content override (a `DisplaySectionConfig` per slug) and an optional skin
    (palette + greeting + decorative accent). Defined as data in a catalog, validated by a
    pure module (`domain/seasons.ts`) that also answers "which season is active for this
    slug, right now?" — the single source of truth both the TV and the admin consult, so
    they can never disagree (the same lesson as `displayName`/`menuItemReadiness`).
  - **Season resolution at render time.** `(tv-portrait)/[slug]/+page.svelte` resolves the
    active season for its slug (date + admin selection + per-screen override) and renders
    that season's composition through the *same* `SectionRenderer`. No new route group; the
    page is still "just config," and the config it reads is now season-aware.
  - **Seasonal skin as data, not duplicated CSS.** The `(tv-portrait)` layout reads the
    active season's skin (palette custom properties, greeting, accent decor) and applies
    them the same way it already applies the holiday accent — one layout, many seasons.
    Valentine's moves from hardcoded CSS into a season record; its decorative assets become
    referenced accents, not copied markup.
  - **Holiday decor subsumed under seasons.** `holidays.ts`'s date rules stay (they're good
    calendar logic), but a season can *reference* a holiday and inherit its date range, so a
    "Valentine" season auto-activates on Feb 14 without re-encoding the date. Standalone
    holiday *decor* (emoji + accent only, no content swap) remains the lightweight path.
  - **Admin season surface in the consolidated `/admin`.** A `SeasonsPage` (ported into
    `packages/admin` alongside the other display surfaces) lets staff: list seasons with
    live/upcoming/past status; create/edit a season (name, dates, skin, per-slug content
    override); assign a season to screens; preview a season on a slug; and set the
    proceeding (default) composition. All MANAGER_PLUS writes, scoped design tokens.
  - **Deprecate the `(tv-valentine)` route group.** Once Valentine exists as a season
    record, the duplicated route group and its three page files are deleted — the seasonal
    variant resolves through the single dynamic route. Git history preserves them.

- **No new runtime dependency.** Seasons are data + the existing token/resolution layer;
  the only new code is a pure domain module, a Convex module (season CRUD + resolution
  query), the admin surface, and a small amount of reactive wiring in the existing layout.

## Impact

- Affected specs: **NEW** `tv-signage-seasons`. Extends `tv-signage-autofit-grid`
  (overflow-safe layout) and `tv-screen-ownership` (dynamic slug route + screen registry),
  both already agreed. The season axis is additive — existing slugs render byte-identically
  when no season is active.
- Affected code:
  - `apps/web-menu/src/lib/domain/{sectionConfig,menuItem,allergens}.ts` → move to
    `packages/domain` (already planned, task #13); NEW `packages/domain/src/seasons.ts`.
  - NEW `apps/web-menu/convex/seasons.ts` (season catalog CRUD + `getActiveSeason` query).
  - `apps/web-menu/src/routes/(tv-portrait)/{layout,[slug]/+page}.svelte` — season
    resolution + skin application wiring (small).
  - DELETE `apps/web-menu/src/routes/(tv-valentine)/` (route group + 3 pages) after the
    Valentine season record is verified to render identically.
  - `packages/admin` — NEW `SeasonsPage.svelte` + season-shared composer wiring; i18n keys.
- Affected data: new `siteSettings` key `season-catalog` (season records) and per-season
  section configs stored under the existing `section-config` idiom keyed by
  `season:<seasonId>/<slug>`. No schema migration — additive keys only. No production data
  writes from dev (read-only against `cheery-setter-27`; season CRUD tested against dev).
- Relationship: depends on the display pipeline port (tasks #13–#17) landing first, because
  the admin `SeasonsPage` is built into `packages/admin` and reuses the shared
  `SectionComposer`. This proposal specifies *what* the season system is; implementation
  is sequenced after the composer is shared.
