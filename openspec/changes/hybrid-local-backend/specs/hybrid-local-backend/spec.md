## ADDED Requirements

### Requirement: Menu read path depends on a backend-agnostic repository
The system SHALL expose a `menuRepository` interface providing `listCategories()` and
`listItemsByCategory(categoryId)`, and the guest menu and TV signage pages SHALL read
through it rather than calling the Convex client directly.

#### Scenario: A page renders the menu
- **WHEN** the guest menu or TV signage page loads category and item data
- **THEN** it obtains that data via `menuRepository.listCategories()` /
  `listItemsByCategory(...)`
- **AND** the page contains no direct `useQuery(api....)` call for menu data

### Requirement: Backend is selected at build time, not per request
The system SHALL resolve the active `menuRepository` implementation at build time from the
`VITE_BACKEND` environment variable, defaulting to the Convex implementation.

#### Scenario: Production build
- **WHEN** the app is built without `VITE_BACKEND=local` (production)
- **THEN** the built bundle contains only the Convex implementation
- **AND** the SQLite/Drizzle code is tree-shaken out — a guest never hits Drizzle

#### Scenario: Local dev build
- **WHEN** the app is built with `VITE_BACKEND=local`
- **THEN** the built bundle uses the SQLite/Drizzle implementation
- **AND** no network call to Convex is made for menu data

### Requirement: Local SQLite mirrors the Convex menu schema
The system SHALL define a Drizzle + SQLite schema that mirrors the `categories` and
`menuItems` Convex tables (the read path's tables), with typed columns and a real
`categoryId` foreign key.

#### Scenario: Schema covers the read path
- **WHEN** the guest menu or TV page renders any field currently sourced from
  `categories` or `menuItems` (name, local/Chinese names, description, price,
  `portionGrams`, `size`, allergens, tags, `optionGroups`, images, availability,
  sort order)
- **THEN** that field is present in the SQLite schema or deserialized from a JSON column
- **AND** items relate to their category via `categoryId`

### Requirement: Local seed reproduces the cloud menu content
The system SHALL provide a local seed that populates SQLite from the same canonical MENU
data the Convex seed uses, so local and cloud start from identical content.

#### Scenario: Local seed runs
- **WHEN** the local seed is invoked against a fresh SQLite database
- **THEN** every category and item in the canonical MENU is inserted
- **AND** the rendered local menu matches the cloud-seeded menu in item count, names,
  prices, and `portionGrams`

### Scenario: Domain logic is unchanged and backend-agnostic
- **WHEN** the menu read path runs locally against SQLite
- **THEN** it feeds data through the same `src/lib/domain/` functions the Convex path uses
- **AND** `src/lib/domain/` imports no backend-specific module (Convex or Drizzle)
