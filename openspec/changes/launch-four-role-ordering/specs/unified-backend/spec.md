## ADDED Requirements

### Requirement: Single backend for all apps
The system SHALL serve every app from the one canonical Convex deployment
(`fulala-platform-menu` / `fleet-corgi-5` in dev), with no app reading a separate
commerce backend.

#### Scenario: web-site reads canonical data
- **WHEN** `apps/web-site` loads its marketing/CMS surfaces (gallery, story, media, reservations)
- **THEN** it reads from the canonical deployment
- **AND** it makes no calls to the retired `_site` deployment

### Requirement: One commerce admin, no duplicate surfaces
The system SHALL keep commerce administration (orders, tables, QR, menu, categories,
displays) and guest ordering in `apps/web-menu` only; `apps/web-site` SHALL be reduced to
marketing + CMS.

#### Scenario: Duplicate web-site commerce surfaces retired
- **WHEN** the consolidation completes
- **THEN** web-site's commerce admin pages and its guest order route no longer exist
- **AND** those functions are performed in web-menu against canonical data

### Requirement: Past states stay recoverable
The system SHALL preserve recoverable historical states without a bespoke versioning
system, relying on platform-native layers.

#### Scenario: Prior deployment still reachable
- **WHEN** a new version is deployed
- **THEN** a prior commit's Vercel preview URL still renders its frozen state
- **AND** the old `_site` deployment remains intact as a snapshot until cutover is verified

#### Scenario: In-app version history preserved
- **WHEN** a display template or order changes
- **THEN** its history remains queryable via `displayVersions` / `orderLedger`
- **AND** a prior published display version can be restored
