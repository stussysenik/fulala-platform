## ADDED Requirements

### Requirement: Menu served from the canonical backend
The system SHALL serve the menu (active categories, available items, names, options, and prices in integer haléř) from the canonical Convex backend (`packages/backend`), and both web apps SHALL read it through that single backend.

#### Scenario: Apps read the canonical backend
- **WHEN** either app loads its menu
- **THEN** the data is fetched from the canonical deployment, not a transitional app-local deployment
- **AND** categories appear ordered by `sortOrder` with only active categories and available items shown

#### Scenario: Legacy mismatched query retired
- **WHEN** the web-site renders or queries menu data
- **THEN** it does not rely on a `category` string filter that the canonical schema does not define
- **AND** it uses the canonical `api.menu.*` contract (directly or via the embedded menu app)

### Requirement: Item images resolve to signed URLs
The system SHALL store menu item images as Convex storage blobs and resolve them to signed URLs at read time, so seeded items render with photos rather than blank placeholders.

#### Scenario: Seeded item has a resolvable image
- **WHEN** the seed runs against a fresh local deployment
- **THEN** each seeded menu item has a `mediaId` referencing a stored blob
- **AND** the menu query returns a non-null signed `imageUrl` for that item

#### Scenario: No deployment URL is persisted
- **WHEN** an item's image is resolved for display
- **THEN** the signed URL is generated on read from the stored blob
- **AND** no hardcoded or deployment-specific image URL is stored on the item record

#### Scenario: Image attach is idempotent
- **WHEN** the seed runs again on a deployment that already has attached images
- **THEN** existing `mediaId` values are left unchanged
- **AND** no duplicate blobs or media rows are created
