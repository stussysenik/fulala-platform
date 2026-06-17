## ADDED Requirements

### Requirement: Real catalog imported read-only from the production source
The system SHALL populate the canonical backend's catalog from the real menu (`menu.fulala.cz` / the production deployment) via an importer that only **reads** the source, so the local canonical menu reflects the real catalog and the production data is never mutated.

#### Scenario: Import never writes the source
- **WHEN** the catalog importer runs
- **THEN** it issues only read operations against the production deployment / live site
- **AND** it writes exclusively to the local canonical deployment
- **AND** no mutation is ever sent to the production deployment

#### Scenario: Imported catalog matches the real menu
- **WHEN** the import completes against a fresh local deployment
- **THEN** categories, items, descriptions, options, price tiers, and allergens reflect the real `menu.fulala.cz` catalog
- **AND** prices are stored in integer haléř with no floating-point representation

### Requirement: Deterministic, idempotent importer
The system SHALL make the importer idempotent and deterministic: re-running it converges the local catalog to the source without creating duplicates or churning unchanged rows.

#### Scenario: Re-running the import is a no-op for unchanged items
- **WHEN** the importer runs twice against the same source
- **THEN** items are matched by a stable key (e.g. `itemCode`)
- **AND** unchanged items are left untouched and no duplicate categories, items, or media are created

#### Scenario: Image attach is idempotent
- **WHEN** the importer attaches images for items that already have a `mediaId`
- **THEN** existing media references are preserved
- **AND** no duplicate blobs are uploaded

### Requirement: Documented provenance
The system SHALL record the provenance of the imported catalog (source, timestamp, item count, importer version) so the data's origin is auditable and reproducible.

#### Scenario: Provenance is captured
- **WHEN** an import completes
- **THEN** a provenance record (or committed manifest) captures the source identifier, import time, and number of categories/items imported
- **AND** the importer version is recorded for reproducibility

### Requirement: Canonical catalog is the single menu source
The system SHALL make the canonical backend the single source of menu truth such that `fulala.cz/menu` renders the canonical catalog and no app-local shadow catalog is read.

#### Scenario: fulala.cz/menu renders the canonical catalog
- **WHEN** `fulala.cz/menu` is loaded
- **THEN** it displays the canonical catalog via `menu.getFullMenu`
- **AND** it does not read from a retired app-local backend

#### Scenario: Both apps read one catalog
- **WHEN** either app renders menu data
- **THEN** the data originates from the canonical deployment
- **AND** a catalog change made once is reflected in both apps without a second edit
