# TV Screen Ownership

A Convex screen registry owns the list of TV screens. Any registered slug is routable through
a single dynamic route — no new route file per screen, no hardcoded array — and admins
create screens from a form.

## Requirements

### Requirement: Any registered slug is routable on the TV without a code change
The TV stack SHALL serve any slug registered in Convex through a single dynamic
`(tv-portrait)/[slug]/+page.svelte` route. The route reads `$page.params.slug`, looks up the
published section config (or canvas live doc) for that slug, and renders through the existing
`SectionRenderer` / `CanvasRenderer` stack. No new route file is added per screen.

#### Scenario: A registered slug renders
- **WHEN** a user opens `/tv-<slug>` for a slug in the screen registry
- **THEN** the dynamic route resolves the published config for that slug and renders it
- **AND** the rendering is identical to the pre-change hardcoded route

#### Scenario: An unknown slug falls back safely
- **WHEN** a user opens `/tv-<slug>` for a slug with no config in Convex or `DEFAULT_SECTION_CONFIGS`
- **THEN** the route renders a universal fallback (info cards) instead of a 404 or a blank

#### Scenario: The three existing slugs serve identically
- **WHEN** `/tv-noodles`, `/tv-dumplings`, and `/tv-info` are opened after the migration
- **THEN** each resolves through the dynamic route and renders byte-identically to before

### Requirement: A Convex screen registry owns the screen list
`convex/screenRegistry.ts` SHALL store `siteSettings["screen-registry"]` as a map of
`slug → ScreenMeta`, where `ScreenMeta` carries `title`, `subtitle`, `defaultCategory`,
`isTvScreen`, `archived`, and `createdAt`. `getScreens` returns all screens sorted by
`createdAt` (archived last); `getScreen` returns one. `registerScreen` is an idempotent
upsert that also calls `displayChannels.createScreen` to ensure the channel entry exists.
`updateScreenMeta` patches `title`/`subtitle` only (slug is immutable). `archiveScreen` sets
`archived: true` and `isActive: false` in page-settings so the TV shows standby.

#### Scenario: The registry lists every screen
- **WHEN** `/admin/displays` queries `getScreens`
- **THEN** every registered screen appears with its metadata, archived ones last

#### Scenario: Registering a screen makes it routable
- **WHEN** `registerScreen` is called with a new slug
- **THEN** the slug is immediately routable on the TV and appears in the admin list
- **AND** a matching `displayChannels` entry exists

#### Scenario: Slug is immutable after creation
- **WHEN** `updateScreenMeta` is called with a slug change
- **THEN** the slug field is ignored; only title/subtitle are patched

#### Scenario: Archiving drops a screen to standby
- **WHEN** `archiveScreen` is called
- **THEN** the registry entry is marked archived and the TV shows standby
- **AND** the slug still routes (to standby), it is not a 404

#### Scenario: The three existing screens are bootstrapped
- **WHEN** `seedScreenRegistry` is run once against a deployment
- **THEN** `tv-noodles`, `tv-dumplings`, and `tv-info` (and `home`) exist in the registry with correct metadata
- **AND** re-running it is a no-op (idempotent)

### Requirement: Admins create screens from a form
`/admin/displays` SHALL provide an inline "New screen" form collecting `slug` (validated
`/^tv-[a-z0-9-]+$/`, with a live URL preview), `title`, optional `subtitle`, and
`defaultCategory` (from `api.menu.listCategories`). On submit it calls `registerScreen` and
then `displaySections.saveDraft` with a generated default config. The new screen appears in
the admin list immediately and the slug is routable; the admin must publish the draft before
the TV shows menu content (until then it falls back to `DEFAULT_SECTION_CONFIGS`).

#### Scenario: Creating a screen makes it live in under 10s
- **WHEN** an admin submits the "New screen" form
- **THEN** the card appears in the active list and `/<slug>` routes immediately
- **AND** an editable draft exists for the slug

#### Scenario: Slug format is enforced before submit
- **WHEN** an admin types an invalid slug (no `tv-` prefix, invalid characters)
- **THEN** the form refuses with the rule stated and the URL preview does not show a valid link

#### Scenario: A draft must be published before the TV shows content
- **WHEN** a newly created screen's draft is unpublished
- **THEN** the TV falls back to the default config for its `defaultCategory` (never blank)
- **AND** publishing from the composer updates the TV live

### Requirement: The admin screen list is driven by Convex, not a hardcoded array
`/admin/displays/+page.svelte` SHALL replace the static `MANAGED_PAGES` array with a live
`getScreens` query. Per-card controls are derived from `screen.isTvScreen` (TV screens show
`showImages`, `showChinese`, `showAllergens`, and the master on/off switch; non-TV screens
show content toggles only). Title and subtitle are editable in place via `updateScreenMeta`;
the slug is displayed read-only.

#### Scenario: The three existing screens appear in the live list
- **WHEN** `/admin/displays` loads
- **THEN** every registered screen renders as a card with the correct toggles for its type
- **AND** all existing toggle interactions (images, Chinese, allergens, master switch) still work

#### Scenario: Editing a title updates the card
- **WHEN** an admin edits a screen's title in place and saves
- **THEN** `updateScreenMeta` is called and the card reflects the new title immediately

### Requirement: Hardcoded TV route directories are removable
Once the dynamic `[slug]` route serves all three existing slugs correctly, the hardcoded
`(tv-portrait)/tv-noodles/`, `tv-dumplings/`, and `tv-info/` directories MAY be deleted.
Deletion is the last step and is verified by `pnpm check` afterward.

#### Scenario: Deletion does not break the three slugs
- **WHEN** the hardcoded directories are removed
- **THEN** `/tv-noodles`, `/tv-dumplings`, and `/tv-info` still serve through `[slug]`
- **AND** `pnpm check` passes
