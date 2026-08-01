## Context

The TV display stack is already well-layered for this change:

- `useQuery` in `src/lib/convex/index.ts` is the single Convex subscription hook —
  one fix there covers every query site.
- `TvCategory.svelte` is the sole component that arranges menu items — layout
  mode belongs on its `.tv-items` container only.
- `SectionRenderer.svelte` already spreads a page-level `overrides` object over
  every section component it renders — `layout` travels through this existing
  channel for free without touching `SectionRenderer` itself.
- `pageSettings` in the TV pages already reads from `api.settings.getPageSettings`
  and builds an `overrides` record — adding `layout` is one more key in that map.
- `updatePageSetting` mutation in `convex/settings.ts` patches any key into the
  `"page-settings"` siteSettings doc — no new mutation or schema change needed.

## Goals / Non-Goals

**Goals**
- Fix the error handler so a failed query stays `undefined` and recovers, never
  leaving a store frozen blank.
- Give the owner a runtime toggle to switch any TV screen between list and bento
  layout without touching code or redeploying.
- The bento grid must stay within the 1080×1920 canvas — autofit is the backstop,
  but the grid should be designed so typical item counts (6–10) fit without scaling.

**Non-Goals**
- Adding `layout` as a per-section `SectionComposer` field (future — would allow
  different layout per section on the same screen; for now it is page-level).
- Bento mode for `extras-list` or `category-photo-grid` sections (those have their
  own layout already; this only applies to `menu-category` sections).
- Any change to the `autofit` action itself — it already handles overflow correctly.
- Deployment to production (`cheery-setter-27`). This change runs against the dev
  deployment (`befitting-woodpecker-912`) and requires `npx convex dev`.

## Decisions

### Decision 1 — Fix `console.error` to not interpolate the query reference
Change line 67 of `src/lib/convex/index.ts` from:
```ts
console.error(`Convex query failed: ${query}`, error);
```
to:
```ts
console.error('Convex query failed:', query, error);
```
The Convex function reference logs as a readable object in DevTools without
coercion. The critical fix is that the handler no longer throws, so `set(undefined)`
always runs.
- *Why not try/catch around the whole callback:* the throw is a programming error,
  not a runtime condition. The right fix is to not throw, not to swallow it.

### Decision 2 — `layout` prop defaults to `'list'`; bento is opt-in
`TvCategory.svelte` gets `export let layout: 'list' | 'bento' = 'list'`. Default
`'list'` means zero change to any screen that has no layout setting stored. The
admin toggle writes `layout: 'bento'` or `layout: 'list'` to Convex; the TV reads
it and passes it in overrides. A slug with no stored `layout` key gets `'list'`.
- *Why:* safest migration path — existing TVs keep rendering exactly as today.

### Decision 3 — Bento grid: `grid-template-columns: repeat(2, 1fr)` + `grid-auto-rows: 1fr`
In bento mode `.tv-items` uses CSS grid. `grid-auto-rows: 1fr` makes every row the
same height (tall rows share space equally). Each item card uses
`flex-direction: column` with the photo spanning full card width at a capped height
(`max-height: var(--tv-bento-photo-size, 260px); object-fit: cover`), then name
and price below. `autofit` on the `.tv-fit` container remains the overflow backstop.

Token: `--tv-bento-photo-size: 260px` added to `tv-portrait.css` (same file as
existing fixed-pixel tokens).

- *Why `grid-auto-rows: 1fr` not fixed px:* the number of items varies per
  category. A proportional row height adapts to whatever items exist without
  requiring a separate calculation.
- *Why not `auto-fit / auto-fill`:* column count is fixed at 2 — this is a
  deliberate design choice, not a responsive layout.

### Decision 4 — `layout` override travels through the existing SectionRenderer overrides channel
`tv-noodles/+page.svelte` (and the other two) already build:
```svelte
$: overrides = {
  showImages: pageSettings.showImages ?? true,
  showChinese: pageSettings.showChinese ?? true,
  showAllergens: pageSettings.showAllergens ?? true,
};
```
Add `layout: pageSettings.layout ?? 'list'` here. `SectionRenderer` spreads
`overrides` onto every section's props. `MenuCategory.svelte` receives `layout` and
forwards it to `TvCategory`.
- *Why:* zero change to `SectionRenderer` itself; the override mechanism exists
  precisely for page-level kill switches and this is the same pattern.

### Decision 5 — Admin toggle: pill button pair, "Dev" badge, no new page
In `/admin/displays/+page.svelte`, the `MANAGED_PAGES` array already drives the
per-screen controls. For each page add a `"List | Bento"` pill toggle (two `<button>`
elements styled as a segmented control) labelled with a small `"Dev"` chip to
signal it is a power-user option. Clicking calls the existing
`updatePageSetting({ slug, patch: { layout: value } })` mutation directly.
The current value is read from the same `pageSettingsQuery` that feeds the TV
displays — no extra query.
- *Why no new page:* the toggle is a single boolean-equivalent choice, not a
  configuration surface that needs its own route. Inline keeps the admin lean.

## Risks / Trade-offs

- **`layout` key in an untyped map**: `siteSettings["page-settings"]` stores a
  `Record<string, unknown>` value. Adding `layout` there works but isn't
  type-checked at the DB boundary. Acceptable given the existing `showImages` etc.
  follow the same pattern. A typed schema for page-settings is a future cleanup.
- **`grid-auto-rows: 1fr` with varying item counts**: if a category has 2 items,
  each row takes half the content area — very tall cards. Mitigation: `max-height`
  cap on the photo + the autofit scale-down if the whole thing is still too tall.
  In practice noodle soups and dumplings have 6–12 items which fills the grid well.

## Migration Plan

1. Fix the error handler (`src/lib/convex/index.ts`) — no deploy needed, verifiable
   immediately in the browser.
2. Add `layout` prop + CSS to `TvCategory.svelte` and `TvMenuItem.svelte` —
   verifiable in `/admin/states` preview or the existing `/preview` route.
3. Thread `layout` through `MenuCategory.svelte` and the three TV page `overrides`
   objects.
4. Add the admin toggle in `/admin/displays/+page.svelte` — requires
   `npx convex dev` running to persist and read back the setting.
5. Manual verification: toggle Bento in admin, open `/tv-noodles` locally, confirm
   2-column grid, no overflow, autofit not needed for typical item count.
