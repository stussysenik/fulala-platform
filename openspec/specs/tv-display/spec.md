# TV Display

Per-screen list/bento layout control for signage, plus hardening so a failing Convex query
never freezes a TV page blank.

## Requirements

### Requirement: TV menu-category sections support a two-column bento layout
`TvCategory` SHALL render its items in either a single-column list or a two-column bento grid,
selected by a `layout: 'list' | 'bento'` prop that defaults to `'list'`. In bento mode each
card places the photo above the name and price, and the grid stays within the 1080×1920
canvas with `autofit` as the overflow backstop.

#### Scenario: Bento renders a two-column grid
- **WHEN** `layout` is `'bento'` for a `menu-category` section
- **THEN** items render in `grid-template-columns: repeat(2, 1fr)` with equal-height rows
- **AND** each card shows the photo on top and the name and price below

#### Scenario: List mode is unchanged
- **WHEN** `layout` is `'list'` (the default)
- **THEN** the section renders identically to the pre-change single-column layout

#### Scenario: A slug with no stored layout defaults to list
- **WHEN** a TV page has no `layout` key in its page settings
- **THEN** it renders in `'list'` mode
- **AND** no screen changes unless an admin opts it into bento

#### Scenario: Bento grid does not overflow the canvas
- **WHEN** a category has a typical item count (6–10) in bento mode
- **THEN** the grid fits within the canvas at the designed size
- **AND** `autofit` scales down only if the content genuinely exceeds the canvas

### Requirement: Admins toggle layout per screen at runtime
`/admin/displays` SHALL show a per-screen "List | Bento" control that writes `layout` to the
existing `siteSettings["page-settings"]` via the current `updatePageSetting` mutation. The TV
picks the change up live through its existing websocket subscription, with no deploy and no
page reload.

#### Scenario: Toggling bento updates the TV live
- **WHEN** an admin sets a screen to `Bento` in `/admin/displays`
- **THEN** the TV page switches to the two-column grid without a reload
- **AND** toggling back to `List` restores the single-column layout

#### Scenario: The control reads its current value from Convex
- **WHEN** `/admin/displays` renders a screen card
- **THEN** the "List | Bento" control reflects the stored `layout` value
- **AND** no extra query beyond the existing `pageSettingsQuery` is made

#### Scenario: No new dependency is added
- **WHEN** the change is reviewed
- **THEN** `layout` is toggled with existing buttons/mutations and the bento grid uses only CSS

### Requirement: TV page overrides include layout
The three TV pages (`tv-noodles`, `tv-dumplings`, `tv-info`) and the dynamic `[slug]` route
SHALL thread `layout` from `pageSettings` into the `SectionRenderer` overrides map, and
`MenuCategory` SHALL forward it to `TvCategory` and on to `TvMenuItem`. No change to
`SectionRenderer` itself.

#### Scenario: Layout reaches the item component
- **WHEN** `pageSettings.layout` is `'bento'`
- **THEN** the value travels page → `SectionRenderer` overrides → `MenuCategory` → `TvCategory` → `TvMenuItem`
- **AND** each item card renders in bento style

### Requirement: A failing Convex query recovers instead of freezing blank
The `useQuery` error handler SHALL never throw while logging, so a failing query keeps its
store at `undefined` and the page falls back to defaults instead of freezing blank.

#### Scenario: A query failure does not blank the page
- **WHEN** a Convex query fails on a TV page
- **THEN** the error handler logs the error without throwing
- **AND** the page renders its fallback content instead of a permanently blank area
