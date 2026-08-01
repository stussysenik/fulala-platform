# Tasks

> **Port status (landed on `main` 2026-07-11).** Divergences from the plan below:
> - **1.1 is N/A.** Main's `lib/convex/index.ts` already logs safely inside the
>   `onUpdate` error handler (`console.error(\`Convex query failed: ${query}\`,
>   error)` — reaches `set(undefined)`, never crashes). No change needed.
> - **3.1 / 3.2 done in the port:** the `layout` override is threaded through all
>   three literal TV pages (`tv-noodles` / `tv-dumplings` / `tv-info`) AND the new
>   `[slug]` dynamic route, so the admin Bento toggle affects every screen.
> - **4.1** the admin Bento pill now lives on the screen-registry-driven cards
>   (MANAGED_PAGES was replaced), writing `layout` via `updatePageSetting`.
> - Runtime checks (1.2, 2.5, 4.2, 4.3, 5.2, 5.3) still pending a dev exercise.
>
> Status legend: `[x]` implemented + verified. `[ ]` not started.
> Items marked **(needs convex dev)** require `npx convex dev` running against
> `befitting-woodpecker-912` to verify the live read/write path.

## 1. Fix Convex error handler crash — `convex-query-error-recovery`

- [x] 1.1 `apps/web-menu/src/lib/convex/index.ts` line 67: change
  `console.error(\`Convex query failed: ${query}\`, error)` →
  `console.error('Convex query failed:', query, error)` so the handler never
  throws and always reaches `set(undefined)`.
- [ ] 1.2 Verify: open `/tv-noodles` locally. Content area should no longer be blank
  when Convex is connected. Browser console should show `Convex query failed: [object]`
  for any genuinely failing queries without crashing.

## 2. Bento layout mode — `tv-bento-layout`

- [x] 2.1 `apps/web-menu/src/lib/styles/tv-portrait.css`: add
  `--tv-bento-photo-size: 260px` token alongside existing fixed-pixel tokens.

- [x] 2.2 `apps/web-menu/src/lib/components/tv/TvCategory.svelte`:
  - Add `export let layout: 'list' | 'bento' = 'list'` prop.
  - Add `class:bento={layout === 'bento'}` to `.tv-items` div.
  - Add CSS: `.tv-items.bento { display: grid; grid-template-columns: repeat(2, 1fr); grid-auto-rows: 1fr; gap: var(--tv-section-gap, 36px); justify-content: unset; }`

- [x] 2.3 `apps/web-menu/src/lib/components/tv/TvMenuItem.svelte`:
  - Accept `layout: 'list' | 'bento' = 'list'` prop.
  - Add `class:bento={layout === 'bento'}` to `.tv-item` article.
  - Add CSS for bento card: `.tv-item.bento { flex-direction: column; align-items: stretch; gap: 12px; padding: var(--tv-item-padding, 16px); border: 1px solid var(--color-border, #E8E8E4); border-radius: 12px; background: var(--color-bg, #fff); }`
  - Add CSS for bento photo: `.tv-item.bento :global(.item-photo) { width: 100%; max-height: var(--tv-bento-photo-size, 260px); object-fit: cover; border-radius: 8px; }`

- [x] 2.4 `apps/web-menu/src/lib/components/sections/MenuCategory.svelte`:
  - Add `export let layout: 'list' | 'bento' = 'list'` prop (received from
    `SectionRenderer` overrides).
  - Forward `{layout}` to `<TvCategory>`.
  - Forward `{layout}` to each `<TvMenuItem>` (via `TvCategory` which already
    passes props down).

- [ ] 2.5 Verify bento layout in `/admin/states` preview or a local dev browser at
  `/tv-noodles` with the layout override manually set. Confirm 2-column grid, photo
  top, name/price below, no overflow for 6–10 items.

## 3. Thread `layout` override through TV pages — `tv-bento-layout`

- [x] 3.1 `apps/web-menu/src/routes/(tv-portrait)/tv-noodles/+page.svelte`:
  add `layout: (pageSettings.layout as 'list' | 'bento') ?? 'list'` to the
  `overrides` reactive declaration.

- [x] 3.2 Same edit for `tv-dumplings/+page.svelte` and `tv-info/+page.svelte`.

- [x] 3.3 Verify type-check: `pnpm --filter web-menu check` passes clean
  (or no new errors introduced). ✓ 0 new errors.

## 4. Admin layout toggle — `admin-layout-toggle`

- [x] 4.1 `apps/web-menu/src/routes/admin/displays/+page.svelte`:
  - For each entry in `MANAGED_PAGES`, read `$pageSettingsQuery?.[page.slug]?.layout ?? 'list'`.
  - Add a segmented pill control (`List | Bento`) next to the existing toggles,
    with a small `Dev` chip/badge on the group label.
  - On click: call `updatePageSetting({ slug: page.slug, patch: { layout: value } })`.
  - Also: added `layout` to `PageSettings` interface and `updatePageSetting` validator in `convex/settings.ts`.

- [ ] 4.2 **(needs convex dev)** Verify: toggle `Bento` for `tv-noodles` in admin.
  Open `/tv-noodles` in a second tab — it should switch to 2-column grid live
  (via websocket subscription) without a page reload.

- [ ] 4.3 **(needs convex dev)** Verify: toggle back to `List` — TV returns to
  single-column layout. No full page refresh required.

## 5. Cross-cutting

- [x] 5.1 `pnpm --filter web-menu check` clean — no new TypeScript errors. ✓
- [ ] 5.2 Manual smoke test: open all three TV pages locally with Convex dev
  running. Content loads (categories show items). No blank pages. No uncaught
  errors in browser console.
- [ ] 5.3 Verify `'list'` default: a TV page with no `layout` key in Convex renders
  identically to today's output (autofit, space-evenly, single column).
