## ADDED Requirements

### Requirement: Season is a named, time-bounded variant resolved by one pure function
The system SHALL model a season as a data record (name, slug, active window, optional skin,
optional per-slug content override, optional holiday-key date inheritance) and resolve the
active season for a slug at a given time through a single pure function
`getActiveSeason(slug, now, catalog, assignments)` that both the TV renderer and the admin
preview call, so they can never disagree on what is showing.

#### Scenario: A season is active within its window
- **WHEN** `now` falls within a season's `[startsAt, endsAt]` window (inclusive) and the
  season is assigned to the slug (or global) and not archived
- **THEN** `getActiveSeason` returns that season
- **AND** a season outside its window, or archived, is never returned as active

#### Scenario: Holiday-key date inheritance
- **WHEN** a season sets `holidayKey` referencing a holiday in `holidays.ts`
- **THEN** its active window is derived from that holiday's occurrence for the current year
  (e.g. a Valentine season auto-activates on Feb 14) instead of hand-typed dates
- **AND** the same holiday occurrence logic `holidays.ts` already exposes is reused, not
  re-implemented

#### Scenario: Tie-break is deterministic
- **WHEN** two seasons are both active and assigned to the same slug
- **THEN** `getActiveSeason` returns the most-recently-created one, deterministically —
  never flickers or returns both

#### Scenario: Per-slug assignment overrides global
- **WHEN** a slug has a per-slug season assignment and a different season is global
- **THEN** the per-slug assignment wins for that slug
- **AND** slugs without a per-slug assignment fall back to the global season (if any)

### Requirement: A season can override content, skin, or both — per slug or globally
A season SHALL be able to swap the content composition (a `DisplaySectionConfig` per slug),
the skin (palette + greeting + decorative accent), or both, and a season with no content
override for a slug leaves that slug on its published composition (fall-through, never
blank).

#### Scenario: Season overrides content for one slug only
- **WHEN** a season is active and carries a `content` override for `tv-dumplings` but not
  `tv-noodles`
- **THEN** `tv-dumplings` renders the season's composition while `tv-noodles` renders its
  published composition — a season may be partial

#### Scenario: Season overrides skin only
- **WHEN** a season is active with a `skin` but empty `content`
- **THEN** every assigned slug keeps its published composition but renders with the
  season's palette, greeting, and decor applied by the layout

#### Scenario: Season overrides both content and skin
- **WHEN** a season is active with both `skin` and a `content` override for a slug
- **THEN** that slug renders the season's composition inside the season's skin

#### Scenario: No season active shows the proceeding menu
- **WHEN** no season is active for a slug (none assigned, none in window, or all archived)
- **THEN** the slug resolves its published `DisplaySectionConfig` → `DEFAULT_SECTION_CONFIGS`
  → info-cards fallback exactly as today — the change is additive, never regressive

### Requirement: Resolution precedence is explicit and fallthrough-safe
The system SHALL resolve what a slug shows by the precedence: standby (off) → live canvas
doc → active-season content (if present for this slug) → published config → built-in
default → info-cards fallback, so a screen always shows something sensible and a live canvas
or the off-switch still wins over a season.

#### Scenario: Live canvas beats season content
- **WHEN** a slug has a live canvas design in `/admin/canvas` AND a season with a content
  override is active
- **THEN** the live canvas renders (it is the staff's explicit "play this design" signal)
  and the season's content override is ignored for that slug

#### Scenario: Off-switch beats season
- **WHEN** a screen's `isActive` is false in page settings
- **THEN** the standby logo renders and no season content or skin is shown

#### Season content is validated at the boundary
- **WHEN** a season with a per-slug `content` override is saved
- **THEN** every entry is validated by the existing `validateSectionConfig` and the write
  is rejected if any entry is malformed — a TV can trust whatever a season stores, the
  same rail as drafts

### Requirement: Seasonal skin is applied by the layout as tokens, not duplicated CSS
The `(tv-portrait)` layout SHALL apply an active season's `skin.palette` as CSS custom
property overrides (the same mechanism it already uses for the holiday accent), pass the
season's `skin.greeting` to the header, and render `skin.decor` from one shared referenced
accent set — so adding a season adds data, not a copied route group.

#### Scenario: Palette tokens override the base palette
- **WHEN** a season with `skin.palette` is active
- **THEN** the layout sets `--color-bg`, `--color-accent`, etc. via `style:` from the
  season's palette, and all section components re-render with the new tokens

#### Scenario: Greeting reaches the header
- **WHEN** a season with `skin.greeting` is active
- **THEN** the header shows the season's greeting in place of the default tagline

#### Scenario: Decor is a referenced accent, not per-season markup
- **WHEN** a season with `skin.decor` (e.g. `valentine`) is active
- **THEN** the layout renders the matching decorative accent from one shared decor slot
  (`aria-hidden`, `pointer-events:none`) — no per-season duplicated SVG markup

### Requirement: Holiday decor remains the lightweight, decor-only path
The system SHALL keep the existing holiday accent (emoji + accent swap, no content change)
as the degenerate case, and a season may set `holidayKey` to inherit a holiday's dates
while adding content/greeting — the two paths coexist in one admin view.

#### Scenario: Holiday-only decor without a season
- **WHEN** a holiday is active per `getHolidayPrefs` and no season references it
- **THEN** the header shows the holiday emoji and accent swap exactly as today — unchanged
  behavior

#### Scenario: Season inherits a holiday's dates
- **WHEN** a season sets `holidayKey: 'valentyn'`
- **THEN** it activates on Valentine's Day without re-encoding the date, and can add a
  greeting + content override on top

### Requirement: Admin can manage seasons from the consolidated `/admin`
A `SeasonsPage` in `packages/admin` SHALL let staff list seasons with live/upcoming/past/
archived status, create/edit a season (name, slug, dates or holiday-key, skin, per-slug
content override via the shared `SectionComposer`), assign/unassign a season to slugs, preview
a season, and archive it — all MANAGER_PLUS writes, scoped tokens, both apps routing to the
same page.

#### Scenario: Create a season with a content override
- **WHEN** staff create a season and compose a content override for a slug in the shared
  `SectionComposer` ("season mode")
- **THEN** the composed config is validated and stored in the season's `content[slug]` and
  the season appears in the list with upcoming/live status by date

#### Scenario: Assign a season to screens
- **WHEN** staff assign a season to one or more slugs (or global)
- **THEN** those slugs resolve the season when its window opens; unassigned slugs stay on
  the proceeding menu

#### Scenario: Preview a season regardless of date
- **WHEN** staff click "Preview" for a season in the admin
- **THEN** the admin opens `/tv/<slug>?season=<id>` (dev/admin), which forces that season to
  resolve regardless of the current date — the same resolver, `now`-independent override

#### Scenario: Archive retires a season without blanking screens
- **WHEN** staff archive a season
- **THEN** it is excluded from resolution (archived seasons are never active) and every slug
  falls back to its published composition — no screen goes blank

### Requirement: The `(tv-valentine)` route group is deprecated by the season system
The system SHALL resolve seasonal variants through the single dynamic route and one season
record; once a Valentine season record renders the variant identically to the old route
group, the duplicated `(tv-valentine)` route group and its three page files SHALL be
deleted, leaving one layout and one dynamic route as the single source of truth for all
seasonal variants.

#### Scenario: Valentine season matches the old route group
- **WHEN** the Valentine season is active
- **THEN** the dynamic route renders the variant byte-identically to the deleted
  `(tv-valentine)` route group (screenshot gate, ≤0.1% drift) before deletion

#### Scenario: Deletion is verified, not assumed
- **WHEN** the `(tv-valentine)` files are deleted
- **THEN** the three base slugs still render the proceeding menu with no season active, and
  the Valentine season still renders the seasonal variant — verified via build + Playwright
  green
