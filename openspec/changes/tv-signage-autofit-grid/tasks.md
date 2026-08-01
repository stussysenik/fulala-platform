# Tasks — tv-signage-autofit-grid

Legend: each step is independently verifiable; run the repro (live URLs + Playwright)
before and after to prove the fix, not just "looks right."

## 0. Repro (already done this session — recorded for continuity)
- [x] 0.1 Reproduce live at real hardware viewport (1920×1080, DPR would-be-2) via
      chrome-devtools MCP against `menu.fulala.cz/tv-noodles`; measured `.tv-items`
      `scrollHeight 1771` vs `clientHeight 1652` = 119px overflow. `/tv-dumplings` same
      component code, same 6-item count, only 19px overflow — confirms content-length-
      driven, not a code difference between pages.
- [x] 0.2 Found the design doc's own hardcoded assumption (`tv-design-system.md`:
      "tv-noodles (5 items)") predates the live category's current 6th item, and the
      Playwright test (`tv-noodles: shows 5 menu items`) still asserts 5 — confirms the
      test suite runs against stale dev-seed data (`fleet-corgi-5`), not live
      (`cheery-setter-27`), so this regression was invisible to CI.

## 1. Autofit mechanism (D1)
- [x] 1.1 Add a Svelte action (e.g. `src/lib/actions/autofit.ts`) that measures an
      element's `scrollHeight` vs `clientHeight` via `ResizeObserver`, and sets
      `--tv-fit-scale` on it to `min(1, clientHeight / scrollHeight)`.
- [x] 1.2 Wire the action onto `TvCategory.svelte`'s `.tv-items` container.
- [x] 1.3 Rewrite `--tv-image-size`, `--tv-price-size`, `--tv-tag-size`,
      `--tv-quantity-size`, `--tv-tier-*-size`, `--tv-allergen-size` (in
      `tv-portrait.css` and/or component defaults) as `calc(<base> *
      var(--tv-fit-scale, 1))`.
      Discovered mid-implementation: Chrome resolves a custom property's own
      `var()` refs at its *declaration* site, not per-consumer, so redefining
      these as `:root` tokens never re-resolves `--tv-fit-scale` once it's
      overridden lower in the tree (verified empirically). Applied the
      `calc(base * var(--tv-fit-scale, 1))` at each consumer's own
      font-size/width declaration instead (PriceTag, BilingualName,
      TvMenuItem, ItemPhoto); tokens in `tv-portrait.css` stay plain values.
      Documented in `tv-design-system.md`'s Token File section.
- [x] 1.4 Clamp: fit-scale never pushes computed font-size below the 24px legibility
      floor (`MIN_FONT_SIZE` in the Playwright suite) — verify the clamp math against
      each token's base size.
      Each consumer wraps in `max(24px, calc(...))`; image size scales but is
      left unfloored (the shared `ItemPhoto` atom is also used by
      CategoryPhotoGrid at smaller fixed sizes — a hard floor there would
      break that unrelated usage).
- [x] 1.5 Verify live: `/tv-noodles` 6 items render with no clip, `.tv-items`
      `scrollHeight <= clientHeight` (re-run the 0.1 measurement script, expect ~0
      overflow). `/tv-dumplings` unaffected (fit-scale stays 1, unchanged from today).
      Verified via chrome-devtools against live `cheery-setter-27` data (dev's
      `VITE_CONVEX_URL` already points at prod, read-only): noodles 119px →
      0px overflow (fit-scale ≈0.924). Dumplings turned out to also have the
      pre-existing 19px overflow the proposal called "negligible" — autofit
      closes that too (fit-scale ≈0.983, near-imperceptible shrink).

## 2. De-hardcode the budget docs (D2)
- [x] 2.1 Update `tv-design-system.md` "Page-Specific Constraints" to state the budget
      is now enforced by autofit (1.x), not a frozen per-page number; keep the current
      counts as informational only, explicitly labeled as a snapshot.
- [x] 2.2 Update the "Design Gate Checklist" item 3/4 (fixed 6/5-item assumptions) to
      reference the autofit gate instead of a magic number.

## 3. Close the test drift (D3)
- [x] 3.1 Replace the hardcoded `tv-dumplings: shows 6 menu items` /
      `tv-noodles: shows 5 menu items` assertions with a query against the same
      category data the page reads (or a `data-item-count` the page exposes), so the
      test always compares rendered `.tv-item` count to *actual* current count.
- [x] 3.2 Strengthen `content does not overflow viewport` to also assert the measured
      `--tv-fit-scale` stayed `>= <floor ratio>` (i.e. it degraded gracefully, not that
      it merely didn't overflow because it silently clipped past the check's tolerance).
- [x] 3.3 Note (do not implement) the residual gap: these tests still run against dev
      seed data, not live `cheery-setter-27` — file as a follow-up once
      `match-localhost-to-live-menu-parity` tooling can keep dev item counts synced.

## 4. tv-info grid audit (D4)
- [x] 4.1 Read `info-cards`, `extras-list`, `category-photo-grid` section components;
      list every hardcoded px value or component-local size default not sourced from a
      shared `--tv-*` token in `tv-portrait.css`.
- [x] 4.2 Fix drift found in 4.1 — route through the shared token set.
- [x] 4.3 Run the same overflow measurement (0.1-style script) against `/tv-info`.

## 5. Verification tooling (D5)
- [x] 5.1 Add a `?grid=1`-gated debug overlay (rulers for page padding, header/footer
      bounds, per-item bands) to the `(tv-portrait)` layout — dev/admin only, never on
      by default.
- [x] 5.2 Visual pass: open all three pages with `?grid=1`, confirm they share one
      rhythm (same page padding, same header/footer heights).

## 6. Ship + verify on real hardware
- [x] 6.1 `pnpm build` + `pnpm test` (Playwright `TV Portrait` project) green.
- [ ] 6.2 Deploy, verify `menu.fulala.cz/tv-noodles`, `/tv-dumplings`, `/tv-info` (and
      the `fulala.cz/menu/tv-*` redirects) with the chrome-devtools measurement script —
      zero overflow on all three.
- [ ] 6.3 Physical TV check per the design doc's existing "Visual check on actual TV
      hardware after deploy" gate item — owner-run, not automatable from here.

## Dependencies / parallelism
- 1 gates 2, 3.2, and 6. 3.1 is independent (can land before or after 1).
- 4 is independent of 1-3 (different components) but shares the token layer — land after
  1.3 to avoid touching the same tokens twice.
- 5 depends on nothing functionally but is most useful once 1 and 4 are both in, so the
  overlay has something consistent to verify against.
