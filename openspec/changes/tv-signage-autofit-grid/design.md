## Context

Three physically-portrait-mounted signage panels (LG 43UR78003LK, 1920×1080 CSS viewport,
DPR 2, 3m viewing distance) share one layout family: `(tv-portrait)/+layout.svelte`
CSS-rotates a 1080×1920 authored canvas 90° to fill the landscape panel output, with
`overflow: hidden` at every ancestor by design (unattended kiosk — no scrollbar, no
pinch-zoom, no remote). That means **there is no escape hatch for overflow**: content that
doesn't fit is not scrolled, it's silently gone.

| Page | Sections | Item source |
| --- | --- | --- |
| `/tv-dumplings` | 1 `menu-category` (`steamed-dumplings`) | `TvCategory` → `TvMenuItem`, currently 6 items, fits (19px slack) |
| `/tv-noodles` | 1 `menu-category` (`noodle-soups`) | same components, currently 6 items, **overflows 119px** |
| `/tv-info` | `info-cards` + `extras-list` + `category-photo-grid` | different components entirely, not measured this session |

The design system (`tv-design-system.md`) encodes a **static per-page space budget**
computed by hand at authoring time for a specific item count (dumplings: 6, noodles: 5).
That's the actual bug: it's a snapshot, not a constraint. Content is edited by staff
through the admin at any time; the layout has no way to know its budget went stale.

## Goals / Non-Goals

**Goals**
- `/tv-noodles`, `/tv-dumplings`, and every `menu-category` section never clip content,
  regardless of item count, at or above the 24px legibility floor already defined in the
  design system.
- The fix is systemic (in the shared `TvCategory`/`TvMenuItem`/token layer), not a
  per-page tweak — adding a 7th item to any category degrades gracefully instead of
  requiring a hand-recomputed budget.
- Item-count drift between dev-seed test data and live menu data becomes a test failure,
  not a silent gap.
- `tv-info`'s section types are verified to share the same spacing/sizing token set as the
  category pages (one grid, three screens).

**Non-Goals**
- Pagination, carousel, or "show N of M items" UX for content that can't fit even at the
  legibility-floor scale. If that's ever hit, it's a content decision (split the category)
  for staff, not a layout mechanism this change builds.
- Rewriting `tv-info`'s section components from scratch. Scope is auditing them against
  the shared token set and fixing drift found, not a redesign.
- Physical TV "Just Scan" / overscan settings. Real, worth re-checking per the design
  doc's existing hardware checklist, but it's an operator setting outside this repo — not
  something code can fix, and the measured 119px overflow reproduces without it.
- Byte/content parity (covered by `match-localhost-to-live-menu-parity`). This change only
  makes layout robust to whatever content that gate says is correct.

## Decisions

### D1 — Autofit via a measured scale ratio, not `transform: scale()`
Two ways to shrink-to-fit: (a) CSS `transform: scale()` on the whole item list, or (b)
compute a ratio and drive the existing `--tv-*-size` custom properties through `calc()`.
Chosen: **(b)**. The codebase already parameterizes every TV dimension as a CSS custom
property (`--tv-image-size`, `--tv-price-size`, `--tv-tag-size`, …) specifically so sizes
are swappable — `transform: scale()` would fight that architecture and blur text (glyphs
rendered at 1x then visually scaled) at the 3m viewing distance where crispness matters
most. Actual font-size changes reflow glyphs at the target size instead.

Mechanism: a small Svelte action (`useAutofit` or similar, colocated with `TvCategory`)
measures `.tv-items` `scrollHeight` vs its available `clientHeight` after the Convex query
resolves (items arrive async — a `ResizeObserver` on the measured element, not a one-shot
mount check, since item count/photos can change the natural height after first paint).
When `scrollHeight > clientHeight`, it sets `--tv-fit-scale: min(1, clientHeight /
scrollHeight)` on the container; every `--tv-*-size` token becomes
`calc(<base> * var(--tv-fit-scale, 1))`. Clamped so the resulting price/name font size
never drops under the 24px floor — below that, the item list stops shrinking further (the
overflow is real content-doesn't-fit, not a scale-away-able rendering issue; see
Non-Goals).

### D2 — De-hardcode the per-page budget, keep the design doc as documentation
`tv-design-system.md`'s "Page-Specific Constraints" numbers (5 items, 6 items, ~303px,
~252px) stay as **current-state documentation** (useful for a human sanity-check) but stop
being load-bearing — the autofit mechanism (D1) is what actually guarantees fit, not the
hand-computed budget. The doc is updated to say so explicitly, so a future editor doesn't
reintroduce the same trap (hardcoding a number that then silently goes stale again).

### D3 — Make the item-count tests assert against reality, not a frozen number
`shows 6 menu items` / `shows 5 menu items` are replaced with an assertion that reads the
category's *actual* current item count (via the same Convex query the page uses, or a
`data-item-count` attribute the page already has reason to expose) and asserts the
rendered `.tv-item` count matches it — i.e., "every item the backend says exists actually
rendered," decoupled from a magic number. Paired with strengthening the existing
`content does not overflow viewport` test (already present, already correct in intent) to
be the actual regression gate: if the item count changes are not accompanied by the
autofit shrinking (D1 broke, or a genuinely-unfittable count was added), this test fails
build/CI instead of shipping silently.

**Residual gap, called out not solved here**: these tests still run against dev-seed data
(`fleet-corgi-5`), not live `cheery-setter-27`. Making the overflow gate run against live
content is a natural follow-up once `menu-parity` tooling (from
`match-localhost-to-live-menu-parity`) is mature enough to keep dev's item counts
synced to live automatically — out of scope here, noted so it isn't lost.

### D4 — Grid consistency is a token audit, not a new layout system
`tv-info`'s three section types already exist and already (mostly) consume `--tv-*`
tokens from the same `tv-portrait.css` sheet the category pages use, per the design doc's
own convention ("Never hardcode px values in TV components. Always use a CSS custom
property."). D4 is: audit `info-cards` / `extras-list` / `category-photo-grid` for any
component that hardcodes a px value or defines its own local default instead of pulling
the shared token, and fix what's found. This is intentionally a verification pass, not new
architecture — the convention already exists, the task is enforcing it actually held.

### D5 — Debug grid overlay for by-eye verification
A `?grid=1` query-param-gated overlay (dev/admin builds only, never shipped to the
production signage URL by default) draws the shared rhythm's rulers — page padding edges,
header/footer bounds, per-item bands — over any `(tv-portrait)` page, so a human can
visually confirm all three pages snap to the same grid, complementing the automated
overflow gate (D3) with the "eyeball it" check the owner asked for.

## Risks / Trade-offs

- **Autofit changes visual density.** A category that used to render at a fixed size will
  now visibly shrink if it grows past its old item count — that's the point, but it's a
  visible behavior change worth a screenshot check on real hardware after landing (per the
  design doc's own "Visual check on actual TV hardware after deploy" gate item).
  Confirm via the /tv-noodles, /tv-info, /tv-dumplings links, ideally with DevTools
  emulation set to 1920×1080 landscape + DPR 2 to match the panels, since the page
  pre-rotates its content for the physical portrait mount.
- **ResizeObserver + async Convex data** means a brief unstyled/unscaled flash before the
  first measurement resolves. Acceptable for unattended signage (no user interaction
  during that window); mitigate by measuring on the same tick data arrives, not a fixed
  timeout.
- **Scale floor means some future content genuinely won't fit.** By design (Non-Goals) —
  the fallback there is a content/product decision, not a deeper layout hack.
