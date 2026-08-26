# Tasks — tv-signage-seasons

Legend: each step is independently verifiable. Seasons are additive — every step keeps the
three base slugs rendering byte-identically when no season is active. The display-pipeline
port (tasks #13–#17: move domain + composer into `packages/admin`) lands first; this change
builds the `SeasonsPage` into the already-shared `packages/admin`.

> Money/load-bearing note: seasons change *what content a screen shows* and *how it is
> skinned*. Content is still a validated `DisplaySectionConfig` (truth at the boundary —
> `validateSectionConfig` runs on every write); resolution is a pure function of (now,
> catalog, assignment) so a TV can never show an unvalidated or ambiguous composition. No
> production writes from dev — season CRUD is tested against the dev deployment; prod
> `cheery-setter-27` is read-only.

## 0. Repro / baseline (prove the gap before fixing)
- [ ] 0.1 Confirm the three base slugs (`tv-dumplings`, `tv-noodles`, `tv-info`) render
      through `(tv-portrait)/[slug]/+page.svelte` and that `(tv-valentine)` duplicates the
      layout + reads the same published config (the anti-pattern to remove).
- [ ] 0.2 Confirm there is currently no data-driven way to show a different composition for
      a date range — only the hardcoded `(tv-valentine)` route group and the thin holiday
      accent swap. (grep for season/valentine; show resolution returns one config/slug.)

## 1. Season domain (pure, no callers yet)
- [ ] 1.1 Add `packages/domain/src/seasons.ts`: `SeasonSkin`, `Season` interfaces (see
      D1), `ACTIVE_DECOR` set, `isActiveSeason(season, now, holidayOccurrences)`,
      `getActiveSeason(slug, now, catalog, assignments)`, `seasonStatus(season, now)`
      ('live'|'upcoming'|'past'). Pure TS, no imports — safe from components *and* Convex.
- [ ] 1.2 `getActiveSeason` tie-break = most-recently-created active season (deterministic);
      `assignments` is `Record<slug, seasonId|'global'|null>` — global seasons apply to all
      slugs, per-slug overrides win over global.
- [ ] 1.3 Unit tests: active window (inclusive start/end), archived excluded, holiday-key
      inheritance (occurrence covering `now`), tie-break, partial content (season active but
      slug absent → caller falls through). Run `vitest` green.

## 2. Season storage + server resolution (Convex)
- [ ] 2.1 Add `apps/web-menu/convex/seasons.ts`: `getSeasons` (all, admin),
      `getSeason({id})`, `upsertSeason` (MANAGER_PLUS; validate `content[*]` via
      `validateSectionConfig`; require `startsAt <= endsAt` or a valid `holidayKey`),
      `archiveSeason({id})`.
- [ ] 2.2 `getActiveSeason({slug, now?})` query — server mirror of the pure resolver that
      reads `siteSettings["season-catalog"]` + assignments; `now` defaults to `Date.now()`
      but is injectable so tests/admin preview can force a date. Validates content at read
      time too (defensive: reject a stored config that no longer validates on this deploy).
- [ ] 2.3 Storage: additive `siteSettings["season-catalog"]` key (`Record<seasonId,
      Season>`) — no schema migration (`value: v.any()` already). Add `seasonAssignments`
      key (`Record<slug, seasonId|'global'|null>`) for per-slug assignment.
- [ ] 2.4 Dev-only `seedValentineSeason` mutation (guarded `NODE_ENV !== 'production'`)
      writes the Valentine season record (palette + greeting + decor from the current
      `(tv-valentine)` CSS, content override only if it differs from published). Idempotent.

## 3. TV resolution + skin wiring (the seam)
- [ ] 3.1 Wire `(tv-portrait)/[slug]/+page.svelte`: resolve active season (query
      `seasons.getActiveSeason({slug})`); if it has `content[slug]` use it, else fall
      through to `getPublishedConfig` → `DEFAULT_SECTION_CONFIGS` → info-cards (D4 chain).
      Pass the active season to the layout (prop/context) for skin.
- [ ] 3.2 Wire `(tv-portrait)/+layout.svelte`: apply `season.skin.palette` tokens via
      `style:` (like the holiday accent today), pass `season.skin.greeting` to the header,
      render `season.skin.decor` accent in one shared decor slot (referenced SVG/emoji set,
      `aria-hidden`, `pointer-events:none`). Holiday decor remains the decor-only path.
- [ ] 3.3 Verify: with no season active, all three slugs render byte-identically to baseline
      (screenshot diff, ≤0.1% drift). With the Valentine season active, the dynamic route
      renders identically to the `(tv-valentine)` route group (screenshot gate).

## 4. Admin `SeasonsPage` (consolidated `/admin`, after tasks #13–#17)
- [x] 4.1 Add `packages/admin` `SeasonsPage.svelte` (scoped tokens; reuses shared
      `SectionComposer` in "season mode"): list seasons with `seasonStatus` badges
      (live/upcoming/past/archived); create/edit form (name, slug, dates or `holidayKey`
      inherit, skin palette picker, greeting, decor); per-slug content override via the
      composer; assign/unassign to slugs (screen registry is the slug source); archive.
      ^cms `SeasonsPage.svelte` (the mature artifact): list/create/edit/assign/preview/archive,
      reads screen registry + published configs, copy/remove content override, `seasonStatus` badges.
- [x] 4.2 Preview action: build `/tv/<slug>?season=<id>` URL (dev/admin) and open it;
      `?season` forces-resolve that season regardless of date (same resolver, `now`-independent
      override) for admin review.
- [x] 4.3 Add i18n keys (shared admin store): season status labels, form labels, decor names,
      greeting placeholder, confirm-archive, preview-open. Port real values; en/cs/zh.
- [x] 4.4 Mount `/admin/seasons` in both web-menu and web-site (shared route); MANAGER_PLUS
      writes via `useAdminMutation`. Verify green via svelte-check + build both apps.
      ^both routes exist + mount shared SeasonsPage; svelte-check green both, build green both.

## 5. Deprecate `(tv-valentine)` + verify + ship
- [ ] 5.1 After 3.3 parity: delete `(tv-valentine)/+layout.svelte` + the three
      `*-valentine/+page.svelte` files. Confirm the Valentine season record renders the
      variant through the single dynamic route. (Git history preserves the old files.)
- [ ] 5.2 Add `?season=<id>` preview param to the dynamic route (dev/admin only) for admin
      review (D5). Never available on the production signage URL by default.
- [ ] 5.3 `pnpm build` + `svelte-check` green both apps; `vitest` green (season domain);
      Playwright `TV Portrait` project green (no overflow; season content still fits —
      autofit from tv-signage-autofit-grid covers it).
- [ ] 5.4 Deploy; verify `menu.fulala.cz/tv-{dumplings,noodles,info}` show the proceeding
      menu (no season active) and that activating the Valentine season in dev shows the
      seasonal variant. Physical TV check per the design doc's existing hardware gate
      (owner-run).

## Dependencies / parallelism
- 1 is independent (pure domain, no callers). 2 depends on 1 (server mirror of the resolver).
- 3 depends on 2 (TV wiring reads the catalog). 4 depends on 3 + tasks #13–#17 (shared
  composer). 5 depends on 3.3 parity + 4.
- 1.3 (unit tests) gates nothing but should land with 1 to keep the resolver trusted.
