# Menu Data Parity

A committed, re-runnable guarantee that the dev deployment `fleet-corgi-5` (which localhost
reads) serves menu content and images byte-identical to the live `menu.fulala.cz` backend
`cheery-setter-27`, proven by a single canonical manifest hash.

## Requirements

### Requirement: Localhost is a byte-verified mirror of the live menu backend
The system SHALL guarantee that the dev deployment `fleet-corgi-5` (which localhost reads)
serves menu content and images that are byte-identical, at the customer-visible layer, to the
live `menu.fulala.cz` backend `cheery-setter-27`. Byte-identity is defined over `menuItems`,
`categories`, and `siteSettings` field values and over the raw bytes of every referenced
image, EXCLUDING Convex-internal `_id` and `_creationTime` (which are deployment-local by
construction).

#### Scenario: Every category serves the same items
- **WHEN** the parity gate runs `menu:getCategoryWithItems` for each category against both
  `cheery-setter-27` and `fleet-corgi-5`
- **THEN** each category returns the same set of items with identical `name`, `nameLocal`,
  `price`, `isAvailable`, `isFeatured`, `isGlutenFree`, `isSweet`, and category membership
- **AND** a difference of even one field on one item fails the gate

#### Scenario: Every referenced image is byte-identical
- **WHEN** the gate hashes every `imageUrl` referenced by `menuItems`
- **THEN** for each file-path image the local static file's SHA-256 equals the SHA-256 of
  the bytes the live backend's origin serves for that path
- **AND** a swapped, resized, or missing image fails the gate

### Requirement: Parity is proven by a single canonical manifest hash
The system SHALL provide a committed, re-runnable script that computes one canonical manifest
hash per deployment over customer-visible menu bytes and asserts the two hashes are equal,
exiting non-zero and printing the exact drift when they are not.

#### Scenario: Matching deployments produce an equal manifest hash
- **WHEN** the script computes `manifest(fleet-corgi-5)` and `manifest(cheery-setter-27)`
- **THEN** the two hashes are equal
- **AND** the script exits `0` and reports parity

#### Scenario: Drift is localized, not just flagged
- **WHEN** the two manifest hashes differ
- **THEN** the script exits non-zero
- **AND** it prints the specific rows (by natural key) and image paths that differ, showing
  the value on each side

#### Scenario: Canonicalization ignores non-customer-visible variance
- **WHEN** two deployments hold the same menu but with different internal `_id`s, and two
  rows share the same `sortOrder`
- **THEN** the manifest hashes are still equal
- **AND** neither the differing `_id`s nor the tie-order registers as drift

### Requirement: The parity source SHALL be the real backend, never the decoy
The system SHALL address the live parity source only as the `cheery-setter-27` deployment URL
and SHALL NOT use the Convex `--prod` binding or dashboard "Production" view, which resolve
to the empty decoy `tremendous-herring-890`.

#### Scenario: The gate refuses the decoy
- **WHEN** the parity gate resolves its live source
- **THEN** it queries `https://cheery-setter-27.convex.cloud` directly
- **AND** if a supplied deployment resolves to `tremendous-herring-890` the gate errors and
  refuses to treat it as prod

### Requirement: Mirroring live content into dev preserves ordering test data
The system SHALL restore live menu content into `fleet-corgi-5` using per-table import with
`_id`/`_creationTime` stripped and `menuItems.categoryId` remapped by category name, and
SHALL NOT use a full-snapshot `--replace` or `--replace-all` that would collide with or
delete the dev-only ordering tables.

#### Scenario: Logins and seated tables survive a mirror
- **WHEN** live menu content is mirrored into `fleet-corgi-5`
- **THEN** `menuItems`, `categories`, and `siteSettings` are replaced with the live data
- **AND** `adminUsers`, `tables`, `qrCodes`, `customerOrders`, and `orderLedger` are left
  unchanged

#### Scenario: Category joins stay intact after remap
- **WHEN** `menuItems` is imported with stripped `_id`s
- **THEN** each item's `categoryId` is remapped to the dev category with the same name
- **AND** no item is left pointing at a non-existent category
