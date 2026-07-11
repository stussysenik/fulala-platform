# Tasks

> **Port status (landed on `main` 2026-07-11).** Divergences from the plan below:
> - **1.7** `seedScreenRegistry` is left ungated (no token) — an idempotent
>   bootstrap matching main's `auth.seedAdmin` convention; run via
>   `npx convex run screenRegistry:seedScreenRegistry` on `befitting-woodpecker-912`.
> - **2.3 / 2.4 NOT done — deliberate.** The literal `tv-noodles` / `tv-dumplings`
>   / `tv-info` route directories are KEPT; the `[slug]` route is purely additive
>   and SvelteKit gives literal routes priority. Deleting them is optional future
>   cleanup, not required for the feature.
> - **3.x** the displays writes (`registerScreen`, `updateScreenMeta`,
>   `archiveScreen`, `updatePageSetting`, `saveDraft`) go through
>   `useAdminMutation` so the MANAGER_PLUS `requireRole` guards authorize them.
> - Runtime checks (1.8, 3.5, 4.5, 5.x) still pending a dev-deployment exercise.
>
> Status legend: `[x]` done + verified. `[ ]` not started.
> **(needs convex dev)** = requires `npx convex dev` running against
> `befitting-woodpecker-912` to verify.

## 1. Screen registry Convex module

- [x] 1.1 `apps/web-menu/convex/screenRegistry.ts`: `ScreenMeta` interface +
  `siteSettings["screen-registry"]` read/write helpers (mirrors `displayChannels`
  pattern).
- [x] 1.2 `getScreens` query — returns `Array<ScreenMeta & { slug: string }>`
  sorted by `createdAt` ascending, archived entries last.
- [x] 1.3 `getScreen` query — single slug lookup, returns `ScreenMeta | null`.
- [x] 1.4 `registerScreen` mutation — upsert with `{ slug, title, subtitle,
  defaultCategory, isTvScreen }`. Internally calls `displayChannels.createScreen`
  to ensure channel entry exists. Idempotent.
- [x] 1.5 `updateScreenMeta` mutation — patch `title` / `subtitle` only (slug is
  immutable post-create).
- [x] 1.6 `archiveScreen` mutation — sets `archived: true` in registry + sets
  `isActive: false` in `page-settings` via `settings.updatePageSetting` so the
  TV shows standby.
- [x] 1.7 `seedScreenRegistry` mutation — dev-only guard (`ctx.auth` or env check);
  writes the three known screens idempotently:
  `tv-noodles / tv-dumplings / tv-info` with their titles, subtitles, and
  default categories. (Also seeds `home` as non-TV screen.)
- [ ] 1.8 **(needs convex dev)** Run `npx convex run screenRegistry:seedScreenRegistry`.
  Verify `getScreens` returns all three with correct metadata.

## 2. Dynamic `[slug]` TV route

- [x] 2.1 `apps/web-menu/src/routes/(tv-portrait)/[slug]/+page.svelte`:
  - Read `SLUG` from `$page.params.slug`.
  - Same two `useQuery` calls as the hardcoded pages:
    `getPublishedConfig({ slug: SLUG })` + `getPageSettings`.
  - Same `overrides` reactive declaration (showImages, showChinese,
    showAllergens, layout).
  - Renders `<SectionRenderer {sections} {overrides} />` inside `.tv-page` div.
- [x] 2.2 Universal fallback: when neither `getPublishedConfig` nor
  `DEFAULT_SECTION_CONFIGS[slug]` has a config, fall back to
  `DEFAULT_SECTION_CONFIGS['tv-info']` (info cards — always has data, never
  blank).
- [ ] 2.3 Verify all three existing slugs render correctly through the new dynamic
  route (temporarily rename `tv-noodles/` directory to `_tv-noodles/` and confirm
  `/tv-noodles` still works via `[slug]`). Rename back after confirming.
- [ ] 2.4 Delete `(tv-portrait)/tv-noodles/`, `tv-dumplings/`, `tv-info/`
  directories. (Do after 2.3 passes.)
- [ ] 2.5 `pnpm --filter web-menu check` clean after deletion. (Currently: 0 new errors from our changes; 2 pre-existing canvas errors.)

## 3. Admin displays — Convex-driven screen list

- [x] 3.1 `/admin/displays/+page.svelte`: replace the `MANAGED_PAGES` const with
  `const screens = browser ? useQuery(api.screenRegistry.getScreens) : null`.
- [x] 3.2 Map `$screens` to the card UI. Derive toggles from `screen.isTvScreen`
  (TV screens: `showImages`, `showChinese`, `showAllergens`, master switch;
  non-TV: content toggles only).
- [x] 3.3 Add `title` and `subtitle` edit-in-place (click-to-edit) on each card
  that calls `updateScreenMeta`. Slug displayed as `<code>` label, read-only.
- [x] 3.4 "Archive" action per card — calls `archiveScreen`; card moves to a
  collapsed "Archived" section at the bottom of the page.
- [ ] 3.5 **(needs convex dev)** Verify the three existing screens appear in the
  admin list with correct titles, toggles, and composer links. All existing toggle
  interactions still work.

## 4. "New screen" creation flow

- [x] 4.1 Add a "New screen" button/panel to `/admin/displays`. Inline (no new
  route) — a small form that expands below the header.
- [x] 4.2 Form fields: `slug` (kebab, validated `/^tv-[a-z0-9-]+$/`, shows live
  URL preview `/<slug>`), `title`, `subtitle` (optional),
  `defaultCategory` (dropdown populated from `api.menu.listCategories` or a
  static list of known category names).
- [x] 4.3 Submit calls `screenRegistry.registerScreen` then
  `displaySections.saveDraft({ slug, config: defaultConfigFor(defaultCategory) })`
  where `defaultConfigFor` creates a single `menu-category` section instance.
- [x] 4.4 On success: form collapses, new card appears in the active list, slug is
  immediately routable. Show a transient "Open ↗" link to `/<slug>`.
- [ ] 4.5 **(needs convex dev)** End-to-end: create `tv-specials` screen with
  `noodle-soups` default. Open `/tv-specials` — should render the noodle soups
  list (via DEFAULT_SECTION_CONFIGS fallback until the draft is published). Publish
  the draft from the composer — TV updates live.

## 5. Cross-cutting

- [x] 5.1 `pnpm --filter web-menu check` clean throughout. (0 new errors from our changes.)
- [ ] 5.2 Smoke test: all three original TV screens serve identically before and
  after hardcoded route deletion.
- [ ] 5.3 Smoke test: archived screen shows standby on TV, card moves to archived
  section in admin.
- [ ] 5.4 Edge case: navigate to `/tv-unknown-slug` (not in registry, not in
  DEFAULT_SECTION_CONFIGS) — renders universal fallback (info cards), not a 404
  or blank.
