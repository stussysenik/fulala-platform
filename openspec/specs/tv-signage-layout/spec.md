# TV Signage Layout

The guarantee that every `(tv-portrait)` signage page renders its full content within the
fixed 1080×1920 authored canvas without clipping, for any item count a category holds, down
to a 24px legibility floor — and that all three signage pages share one spacing/sizing
token set.

## Requirements

### Requirement: TV signage content never clips regardless of item count
The system SHALL guarantee that every `(tv-portrait)` page (`/tv-info`, `/tv-noodles`,
`/tv-dumplings`) renders its full content — food photo, dish name (local + Chinese +
English), price, allergen badges, tags — within the fixed 1080×1920 authored canvas
without any element being clipped by an ancestor `overflow: hidden`, for any item count a
category currently holds, down to the 24px legibility floor.

#### Scenario: A category grows past its originally-authored item count
- **WHEN** staff add a menu item to a category rendered on a `(tv-portrait)` page, growing
  its item count beyond what the page was last visually verified against
- **THEN** the page's item list measures its own overflow at render time and shrinks its
  size tokens (image, price, name, tag) proportionally to fit
- **AND** no element's bottom or right edge exceeds its container's bounds by more than a
  2px tolerance

#### Scenario: Content still doesn't fit at the legibility floor
- **WHEN** the required shrink to eliminate overflow would push rendered text below 24px
- **THEN** the system does not shrink further (never renders illegible text)
- **AND** the residual overflow is a known, surfaced condition (test failure / explicit
  signal), not a silent clip

#### Scenario: A category that already fits is visually unchanged
- **WHEN** a category's natural content height is at or under its available space (e.g.
  `/tv-dumplings` today)
- **THEN** the fit-scale is `1` and rendered sizes match the design system's base tokens
  exactly — the autofit mechanism is a no-op when nothing needs to shrink

### Requirement: Item-count test assertions track live category state, not a frozen number
The system SHALL verify TV page item counts against each category's actual current item
count, not a hardcoded number captured at test-authoring time.

#### Scenario: A menu edit changes item count
- **WHEN** a category's item count changes (item added, removed, or marked unavailable)
- **THEN** the Playwright test suite's item-count assertion for that page passes or fails
  based on the new actual count, not a value that predates the edit
- **AND** the corresponding overflow test is exercised against that same new count

### Requirement: All three signage pages share one spacing/sizing token set
The system SHALL source every `(tv-portrait)` page's spacing and sizing (page padding,
header/footer bounds, item gaps, image size, font sizes) from the shared `--tv-*` custom
property set in `tv-portrait.css`, with no component-local hardcoded px value overriding
it.

#### Scenario: tv-info's sections use the shared tokens
- **WHEN** `info-cards`, `extras-list`, or `category-photo-grid` render spacing or sizing
- **THEN** each value resolves to a `--tv-*` custom property defined in `tv-portrait.css`
- **AND** no component defines a conflicting local default for a value that already has a
  shared token

#### Scenario: A grid overlay makes the shared rhythm visually verifiable
- **WHEN** a `(tv-portrait)` page is loaded with `?grid=1` in a non-production context
- **THEN** an overlay draws the shared page-padding, header/footer, and item-band
  boundaries
- **AND** the overlay is absent by default (not shipped to the production signage URL
  without the query param)
