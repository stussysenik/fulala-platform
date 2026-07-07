## Why

`menu.fulala.cz/tv-noodles` is cropping content on the physical signage — the top item's
price is clipped. Root-caused this session, live, at the real hardware viewport
(1920×1080, DPR 2, matching the LG 43UR78003LK panels), not guessed:

1. **`src/lib/design/tv-design-system.md` hardcodes tv-noodles' entire layout budget for
   5 items** (`Per-item budget: ~303px`, computed against a 5-item content area). The live
   `noodle-soups` category now has **6** items. Nobody updated the budget, and nothing
   enforces item count against it.
2. **Measured overflow proves it**: `.tv-items` on `/tv-noodles` — `scrollHeight 1771` vs
   `clientHeight 1652` = **119px overflow**, clipped by the ancestor `overflow: hidden`
   chain (`.tv-rotation-wrapper` → `.tv-portrait-page` → `.tv-portrait-content`, all
   intentionally non-scrolling for kiosk hardening). `/tv-dumplings`, same component code,
   same 6-item count, overflows by only **19px** (negligible) — this is content-length-
   driven (noodles' descriptions run longer), not a per-page code difference. Both pages
   are thin wrappers around the same shared `TvCategory` → `TvMenuItem` chain.
3. **No fallback exists.** `ItemPhoto.svelte` hard-floors the item image at
   `--tv-image-size` (120px) via `min-width`/`min-height` + `flex-shrink: 0`; `TvMenuItem`
   text runs at fixed `--tv-*-size` custom properties. `flex-shrink` on `.tv-item` can
   never shrink below that floor, so when natural content height exceeds the fixed
   1080×1920 canvas, it silently overflows and gets clipped — no autofit, no truncation,
   no scroll (grep confirms no autofit/ResizeObserver/clamp utility exists anywhere in
   `apps/web-menu/src/lib`).
4. **The regression is invisible to CI.** `tests/tv-portrait.spec.ts` already asserts
   `tv-noodles: shows 5 menu items` and has a `content does not overflow viewport` test —
   but Playwright's `webServer` boots against `localhost:5173` / dev backend
   (`fleet-corgi-5`), whose seed data still has 5 noodle items. The overflow test *would*
   have caught this on live data; it can't catch it against stale dev-seed data. This is
   the same class of drift `match-localhost-to-live-menu-parity` closed for menu
   **content** bytes — it did not cover item-**count**-driven layout risk.
5. Separately, the TV hardware checklist in the design doc calls out **"Just Scan" must be
   On** to prevent panel-level overscan cropping — worth re-verifying on the physical
   units, but the 119px overflow reproduces independent of that setting (measured in a
   plain browser), so it is not the primary cause here.

The owner also asked for this to be systemic, not a one-off patch: the three signage pages
(`tv-info`, `tv-noodles`, `tv-dumplings`) should share one verifiable grid/rhythm, and this
class of bug ("content grew, layout silently clipped") must not be able to recur unnoticed.

## What Changes

- **NEW `tv-signage-layout` capability** — the TV pages become overflow-safe by
  construction instead of by manually-budgeted assumption:
  - Runtime **autofit**: a shared measuring mechanism (Svelte action / ResizeObserver) on
    each category's item list computes a fit-scale ratio when natural content height
    exceeds the available box, and drives the existing `--tv-image-size` /
    `--tv-*-size` token set through it — so an added menu item shrinks the layout instead
    of overflowing it. Clamped at the design system's own **24px legibility floor**; below
    that floor the fix does not invent pagination/carousel (explicit non-goal, flagged for
    a future change if content ever grows past what any scale can absorb).
  - **De-hardcode the per-page item budget.** `tv-design-system.md`'s "Page-Specific
    Constraints" become derived from live category item counts, not a number frozen at
    authoring time.
  - **Close the drift blind spot**: the Playwright item-count assertions
    (`shows 6 menu items` / `shows 5 menu items`) become data-driven (assert "whatever the
    category has right now doesn't overflow"), not magic numbers pinned to 2026-07-06
    seed data — so a menu edit that changes item count is verified against the actual
    layout budget again, every run.
  - **Shared grid audit**: verify `tv-info`'s different section types (`info-cards`,
    `extras-list`, `category-photo-grid`) key off the same `--tv-*` token set as
    `tv-noodles`/`tv-dumplings` rather than ad-hoc local values, so all three pages share
    one rhythm (page padding, header/footer heights, content gaps).
  - **Verification tool**: a debug grid-overlay mode (query param, dev/admin only) so the
    three pages' alignment can be checked by eye against the same rulers, plus the
    extended Playwright overflow gate as the objective, re-runnable proof.

## Impact

- Affected specs: **NEW** `tv-signage-layout`.
- Affected code: `apps/web-menu/src/lib/components/tv/{TvCategory,TvMenuItem}.svelte`,
  `apps/web-menu/src/lib/components/atoms/{ItemPhoto,PriceTag,BilingualName}.svelte`,
  `apps/web-menu/src/lib/styles/tv-portrait.css`, `apps/web-menu/src/lib/design/
  tv-design-system.md`, `apps/web-menu/tests/tv-portrait.spec.ts`. Section components used
  only by `tv-info` (`info-cards`, `extras-list`, `category-photo-grid`) are audited, not
  necessarily rewritten.
- No backend/Convex changes. No production data writes — this is display-layer only,
  reading the same `cheery-setter-27` menu data that already renders on all three screens.
- Relationship: extends `match-localhost-to-live-menu-parity`'s drift-prevention philosophy
  (objective, committed, re-runnable gates instead of "looked right in review") to
  item-count-driven layout risk, which that change didn't cover.
