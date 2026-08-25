## Context

Three portrait-mounted signage panels render from one composable pipeline. A screen is
identified by a **slug** (`tv-dumplings`, `tv-noodles`, `tv-info`, and any slug registered
in the screen registry). Each slug resolves a `DisplaySectionConfig` from
`displaySections.getPublishedConfig({ slug })`, falling back to `DEFAULT_SECTION_CONFIGS`,
and renders it through `SectionRenderer`. The `(tv-portrait)/+layout.svelte` supplies the
rotation wrapper, header/footer, clock, schedule, the per-page display toggles, the
standby screen, and (today) a thin holiday accent swap. The dynamic route
`(tv-portrait)/[slug]/+page.svelte` already makes *any* registered slug routable with zero
code changes — seasons plug into this exact seam.

The gap: resolution returns exactly one config per slug. There is no notion of "show a
different composition for a period of time," and no way to change the skin without copying
the whole route group (the `(tv-valentine)` anti-pattern). The existing pieces a season
must orchestrate:

| Concern | Current home | Season touch |
| --- | --- | --- |
| Content composition | `displaySections` draft/publish, `section-config` key | read a season-scoped config when one is active |
| Page chrome / skin | `(tv-portrait)/+layout.svelte` + hardcoded valentine CSS | layout reads active season's palette/greeting/decor as data |
| Calendar logic | `domain/holidays.ts` (`activeHolidays`, date rules) | seasons *may* inherit a holiday's date range |
| Per-screen toggles | `page-settings` (`showImages` etc.) | unchanged — still win as overrides |
| Standby / on-off | `page-settings.isActive` | unchanged — still wins over season |
| Live canvas design | `displayChannels.getLiveDocs` | unchanged — a live canvas still beats section content |
| Admin | `/admin/displays` + `SectionComposer` | NEW `SeasonsPage` reusing the shared composer |

The invariant a season must never break: **a screen is always showing *something*
sensible.** Resolution precedence (highest wins) is: standby (off) → live canvas → active
season config → published config → `DEFAULT_SECTION_CONFIGS` → info-cards fallback. If a
season is active but has no override for a slug, that slug falls through to its published
config — a season can be partial (e.g. only dumplings gets a Christmas menu) without
blanking the others.

## Goals / Non-Goals

**Goals**
- A season is a named, time-bounded variant a staff member can create, preview, assign to
  screens, and retire from `/admin` — no developer, no route-group copy, no redeploy.
- A season can override **content** (a different `DisplaySectionConfig` per slug), **skin**
  (palette + greeting + decorative accent), or both — for one slug or all.
- Season resolution is a single pure function of (now, catalog, per-slug assignment) that
  both the TV and the admin call, so "what the admin previews" and "what the TV shows" are
  always the same composition.
- Valentine's moves from hardcoded `(tv-valentine)` CSS into a season record and the
  duplicated route group is deleted.
- Existing slugs render byte-identically when no season is active (additive change).
- Holiday date logic is reused, not rewritten; standalone holiday *decor* (emoji + accent,
  no content swap) stays the lightweight path.

**Non-Goals**
- Per-screen *independent* clocks/schedules per season. A season swaps content + skin; the
  shared clock/schedule block stays as-is (shows the real date either way).
- A season scheduler that auto-publishes canvas designs. Canvas "live design" selection
  stays a manual `/admin/canvas` action; seasons compose *section* content. (A future
  change can let a season reference a canvas docId — the resolution table leaves the row.)
- Animations beyond the existing accent/decor. Seasons reuse the token layer; a season's
  decor is a small referenced SVG/emoji set, not a new motion system.
- Auth-gating season *preview* on the TV URL. TV routes stay public; preview is an admin
  tool (and an optional `?season=<id>` preview param, dev/admin builds only).

## Decisions

### D1 — Season is data in a catalog, resolved by one pure function
A `Season` record:
```ts
interface SeasonSkin {
  /** CSS custom-property overrides applied to the layout (palette). */
  palette?: { bg?: string; surface?: string; accent?: string; text?: string; muted?: string; price?: string };
  greeting?: string;      // header greeting (i18n key or literal)
  decor?: 'none' | 'valentine' | 'christmas' | 'easter' | 'mid-autumn'; // referenced accent set
}
interface Season {
  id: string;             // stable id, e.g. 'valentine-2026'
  name: string;           // "Valentine's Day"
  slug: string;           // unique, kebab-case
  startsAt: number;       // epoch ms (UTC midnight) — active window start
  endsAt: number;         // epoch ms (UTC midnight, inclusive) — active window end
  skin: SeasonSkin;
  /** Per-slug content override. Slugs absent here fall through to their published config. */
  content?: Record<string, DisplaySectionConfig>;
  /** Inherit a holiday's date range instead of hand-typing startsAt/endsAt. */
  holidayKey?: string;    // refs holidays.ts key; resolution uses the holiday's occurrence
  archived: boolean;
  createdAt: number;
}
```
Stored under `siteSettings["season-catalog"]` as `Record<seasonId, Season>` — same idiom as
`section-config` / `display-channels`. The pure resolver (`domain/seasons.ts`):
`getActiveSeason(slug, now, catalog, assignments) → Season | null`. Active = not archived,
`now ∈ [startsAt, endsAt]` (or the referenced holiday's occurrence covering `now`), and
assigned to that slug (or global). Tie-break: most-recently-created wins (deterministic).
Pure + deterministic → unit-testable without a DB, and the admin preview calls the *same*
function the TV does.

*Why not per-season route groups:* that's the bug. Resolution is a data lookup; a season
that only changes skin is just a season with an empty `content` map.

### D2 — Content override reuses the section-config idiom, keyed by season
A season's `content[slug]` is a plain `DisplaySectionConfig` validated by the existing
`validateSectionConfig` at write time (truth at the boundary — same rail as drafts). It is
*composed* in the shared `SectionComposer` (opened in "season mode" for a slug) and stored
inline in the season record, NOT in a separate publish pipeline — a season is the unit of
publish, the way a draft→publish is the unit for the proceeding menu. This keeps one
content model (`DisplaySectionConfig` + `SectionRenderer`) and one composer.

### D3 — Skin is applied by the layout as tokens, exactly like the holiday accent today
The layout already does `style:--color-accent={holiday?.accentColor}`. It gains: if an
active season has a `skin.palette`, apply each token; if `skin.greeting`, pass it to the
header; if `skin.decor`, render the referenced decorative accent (one shared decor slot,
not per-season duplicated CSS). Holiday *decor* (emoji + accent, no content) becomes the
degenerate case: a season with empty `content` and a `decor` + `palette`, or — to avoid
catalog bloat — the *existing* holiday accent path stays for decor-only and a season is
only created when you want a content swap and/or a named greeting. (Decision: keep both
paths; a season may set `holidayKey` to inherit dates *and* add content/greeting.)

### D4 — Resolution precedence is explicit and fallthrough-safe
For a slug at `now`:
1. `isActive === false` (page-settings) → standby. *(unchanged)*
2. A live canvas doc for the slug → render canvas. *(unchanged)*
3. Active season for the slug **and** `season.content[slug]` exists → that config.
4. Else active season but no override for this slug → fall through to #5.
5. `getPublishedConfig({ slug })` → published composition.
6. `DEFAULT_SECTION_CONFIGS[slug]` → built-in default.
7. Info-cards fallback (never blank). *(from tv-screen-ownership D-fallback)*

The page is still "just config"; it now picks the config from a 3→5→6 chain instead of 5→6.

### D5 — Admin `SeasonsPage` in the consolidated `/admin`, reusing the shared composer
Built into `packages/admin` (after tasks #13–#17 port the composer). Surfaces:
- Season list with status (live/upcoming/past/archived) from the pure resolver.
- Create/edit form: name, slug, dates (or `holidayKey` inherit), skin (palette picker,
  greeting, decor), and per-slug content override via the shared `SectionComposer` in
  "season mode."
- Assign/unassign a season to slugs (screen registry is the source of slug list).
- Preview: open `/tv/<slug>?season=<id>` (dev/admin) to force-resolve that season
  regardless of date — the same resolution function, `now`-independent override for review.
- Archive (retire) — never hard-delete; history is kept.
All writes MANAGER_PLUS. Scoped design tokens; i18n keys for the new strings.

### D6 — Deprecate `(tv-valentine)` after parity
Create the Valentine season record (palette + greeting + decor + per-slug content if any),
verify it renders byte-identically through the dynamic route (screenshot gate), then delete
the route group + 3 pages. Git history keeps the old files; the migration is reversible
until deletion is verified.

## Risks / Trade-offs

- **Two presentation-switching paths (holidays vs seasons) could confuse staff.** Mitigation:
  holidays stay the *decor-only* lightweight path (emoji + accent, no content, no greeting);
  a season is the *named variant* with content/greeting. The admin surfaces them in one
  "Seasons & holidays" view with clear status, so the distinction is visible, not implicit.
- **`now` on the TV is the client clock.** A wrong device clock could show the wrong season.
  Acceptable: signage panels are NTP-synced in the design doc's hardware checklist, and the
  active window is inclusive with a sane default (no season = proceeding menu). Mitigation:
  resolution clamps to the most-recently-created active season, so overlap degrades
  predictably instead of flickering.
- **Season content is composed in the shared composer, which is being ported.** This change
  is sequenced *after* tasks #13–#17 so the composer is already in `packages/admin`; until
  then the season admin can be validated against the web-menu-local composer, but the
  target is the shared one (called out in Impact, not re-specified per task).
- **Decor assets (valentine hearts/fortune) move from inline SVG to referenced slots.**
  Low risk: they're decorative, `aria-hidden`, `pointer-events:none`; centralizing them in
  one decor slot is strictly less code than the per-page copies.

## Migration Plan

1. Add `packages/domain/src/seasons.ts` (Season/SeasonSkin types, `getActiveSeason`,
   `seasonStatus`, pure + tested) — no callers yet, verify green.
2. Add `convex/seasons.ts`: `getSeasons`, `getSeason`, `upsertSeason`, `archiveSeason`,
   `getActiveSeason` query (server mirror of the pure resolver, reads `season-catalog`).
3. Add `siteSettings["season-catalog"]` key (additive; no schema change — `value: v.any()`
   already). Seed a Valentine season record via a dev-only mutation.
4. Wire `(tv-portrait)/[slug]/+page.svelte` + `layout.svelte` to resolve the active season
   and apply skin/content per D3/D4. Verify the three base slugs render identically with no
   season active, and that the Valentine season renders identically to the `(tv-valentine)`
   route group (screenshot gate).
5. Build `packages/admin` `SeasonsPage` (after tasks #13–#17) — list/create/edit/assign/
   preview/archive; i18n keys.
6. Delete `(tv-valentine)` route group + 3 pages after parity is verified.
7. Add `?season=<id>` preview param (dev/admin) to the dynamic route for admin review.
