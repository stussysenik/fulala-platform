## Context

The rendering stack is already layered correctly for this change:

- `(tv-portrait)/+layout.svelte` resolves `slug` from `$page.url.pathname` — a
  dynamic `[slug]` param will land in `$page.params.slug` and works identically.
- The layout already reads `api.displayChannels.getLiveDocs` and
  `api.settings.getPageSettings` keyed by slug, so a new slug just gets a new
  key; no layout changes needed.
- `api.displaySections.getPublishedConfig({ slug })` + `DEFAULT_SECTION_CONFIGS`
  fallback chain already handles any slug string — the new route file is thin.
- `displayChannels.ts` already has `createScreen` and `getChannels`. We are
  extending it with metadata, not replacing it.

## Goals / Non-Goals

**Goals**
- Any slug registered in Convex is routable on the TV with zero code changes.
- The admin fully owns the screen list — create, label, archive, no hardcoded array.
- Existing three screens render byte-identically after the migration.
- Screen creation is a single form action; the new screen is live in under 10s.

**Non-Goals**
- Renaming a slug (changing the URL). Title/subtitle can be updated but the slug
  is immutable after creation — it is the primary key.
- Canvas design creation from the "New screen" form. That stays in `/admin/canvas`.
  The form only creates a section-config-based screen.
- Multi-screen layouts (one TV showing two slugs). Single slug per physical TV.
- Authentication/access control on TV URLs. They remain publicly routable.

## Decisions

### Decision 1 — Dynamic `[slug]` route; hardcoded files deleted last
Add `(tv-portrait)/[slug]/+page.svelte` first. It is structurally identical to the
three existing page files: reads `SLUG = $page.params.slug`, runs the same two
`useQuery` calls (`getPublishedConfig` + `getPageSettings`), builds the same
`overrides` map, renders `<SectionRenderer>`. After verifying all three existing
slugs serve correctly through the new route, delete the three hardcoded directories.
- *Why delete:* SvelteKit prefers exact routes over dynamic ones — while both
  exist, `/tv-noodles` would still hit the old hardcoded file, defeating the point.
- *Safety:* verify dynamic route before deleting; git history preserves the old files.

### Decision 2 — Screen registry as a new `screenRegistry.ts` Convex module
A new `siteSettings["screen-registry"]` key holds
`Record<slug, ScreenMeta>` where:
```ts
interface ScreenMeta {
  title: string;          // "TV — Noodles"
  subtitle: string;       // "Polévky s nudlemi / Noodle soups screen"
  defaultCategory: string; // "noodle-soups" — used to seed the first draft
  isTvScreen: boolean;    // drives the master on/off switch in admin
  archived: boolean;      // excluded from main list but still routable
  createdAt: number;
}
```
Queries: `getScreens` → `ScreenMeta[]` sorted by `createdAt`.
Mutations: `registerScreen` (upsert; also calls `displayChannels.createScreen`
internally to ensure the channel entry exists), `updateScreenMeta` (patch title/
subtitle only — slug is immutable), `archiveScreen`.
- *Why a separate module not extending `displayChannels`:* channel data (which
  canvas design is live) and registry data (what screens exist, human labels) are
  different concerns with different write cadences. Keeping them split matches the
  existing pattern (`page-settings` vs `section-config` vs `display-channels`).

### Decision 3 — Bootstrap mutation seeds the three existing screens
A `seedScreenRegistry` mutation (dev-only, guarded by `process.env.NODE_ENV !==
'production'` check) writes the three known screens into the registry:
```
tv-noodles  → { title: "TV — Noodles",   defaultCategory: "noodle-soups",   isTvScreen: true }
tv-dumplings→ { title: "TV — Dumplings", defaultCategory: "steamed-dumplings", isTvScreen: true }
tv-info     → { title: "TV — Info",      defaultCategory: "extras",          isTvScreen: true }
```
Run once with `npx convex run screenRegistry:seedScreenRegistry` against the dev
deployment. Idempotent — safe to re-run.
- *Why not a migration file:* the registry is additive metadata on top of already-
  working slugs; a runnable mutation is lighter than a migration harness for this.

### Decision 4 — "New screen" form: slug + title + category → one admin action
The form collects: `slug` (kebab-case, validated against `/^tv-[a-z0-9-]+$/`),
`title` (display name), `defaultCategory` (dropdown from `api.menu.listCategories`).
On submit: call `screenRegistry.registerScreen` which internally calls
`displayChannels.createScreen` and then call
`displaySections.saveDraft({ slug, config: defaultConfigFor(category) })` to seed
an editable draft. The screen appears in the admin list immediately and the slug
is routable on the TV.
- *Slug pattern enforced:* `tv-` prefix is required to keep the admin's
  `isTvScreen` flag trustworthy without extra metadata.
- *No "publish" step on create:* the draft is saved but not published. The admin
  must open the composer and publish before the TV shows menu content. Until then
  the TV falls back to `DEFAULT_SECTION_CONFIGS` (which uses the same
  `defaultCategory` so the screen is never blank if that category has data).

### Decision 5 — Admin list driven by `getScreens`; shape preserved
`MANAGED_PAGES` is removed. The admin queries `getScreens` and maps each
`ScreenMeta` to the same card UI. The `toggles` array per card is derived:
TV screens (`isTvScreen: true`) show `showImages`, `showChinese`, `showAllergens`
and the master on/off switch. Non-TV screens (`home`) show only content toggles.
This replaces the hardcoded per-entry `toggles` arrays with a rule.

## Risks / Trade-offs

- **Slug immutability after creation**: if the owner makes a typo, they must
  archive the bad slug and create a new one. The old URL still routes to standby.
  Mitigation: the "New screen" form validates slug format and shows a preview of
  the resulting URL before submission.
- **`DEFAULT_SECTION_CONFIGS` fallback for new slugs**: an unknown slug hits the
  `DEFAULT_SECTION_CONFIGS[slug]` lookup which returns `undefined`. Add a
  universal fallback: if neither Convex nor the local map has a config for the
  slug, render a single `info-cards` section (safe, always has data).

## Migration Plan

1. Add `convex/screenRegistry.ts` with `getScreens`, `registerScreen`,
   `updateScreenMeta`, `archiveScreen`, `seedScreenRegistry`.
2. Add `(tv-portrait)/[slug]/+page.svelte` (do NOT delete hardcoded files yet).
3. Run `npx convex run screenRegistry:seedScreenRegistry` against dev.
4. Verify `/tv-noodles`, `/tv-dumplings`, `/tv-info` all serve correctly through
   the dynamic route by temporarily renaming one hardcoded directory and testing.
5. Update `/admin/displays/+page.svelte` to use `getScreens`.
6. Add "New screen" form to admin; test creating a new slug end-to-end.
7. Delete the three hardcoded route directories.
8. Add the universal fallback config for unknown slugs.
