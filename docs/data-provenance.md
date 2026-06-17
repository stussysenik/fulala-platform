# Data Provenance & Backup Ledger

> Hard rule: **never lose data.** Convex stays the primary store, but never the *only* copy.
> Every snapshot is named deterministically, hashed, and replicated to ≥2 independent locations.

## Deterministic naming convention

```
fulala__<env>__<convex-deployment-id>__<UTC-ISO8601-compact>.zip
```

- `<env>` ∈ `prod` | `local` | `dev`
- `<convex-deployment-id>` — the real Convex deployment name; **carries provenance** (e.g. `cheery-setter-27`). We do NOT rename the live deployment (that risks data); we pin its id in every artifact instead.
- `<UTC-ISO8601-compact>` — `YYYYMMDDThhmmssZ`, UTC, lexicographically sortable.

Example: `fulala__prod__cheery-setter-27__20260616T224207Z.zip`

Extracted / open-format dirs and PocketBase mirror files reuse the same stem.

## Storage locations (≥2, independent)

1. `backups/` in repo root — **gitignored** (binaries stay out of git; this ledger tracks their hashes).
2. `~/Library/Mobile Documents/com~apple~CloudDocs/fulala-backups/` — iCloud Drive.
3. (planned) cloud bucket / private backup repo — third copy.

## How to capture a fresh snapshot (read-only on source)

```bash
cd apps/web-menu
TS=$(date -u +%Y%m%dT%H%M%SZ)
OUT="../../backups/fulala__prod__cheery-setter-27__${TS}.zip"
CONVEX_DEPLOYMENT=prod:cheery-setter-27 npx convex export --include-file-storage --path "$OUT"
# then: copy to iCloud, shasum -a 256, append a ledger row below
```

## Snapshot ledger

| Snapshot | Deployment | Captured (UTC) | Size | SHA-256 | Locations | Verified |
|---|---|---|---|---|---|---|
| `fulala__prod__cheery-setter-27__20260616T224207Z.zip` | prod:cheery-setter-27 | 2026-06-16 22:42Z | 3.6M | `22966b8b83af2e366bf89d87fe533815e134a3344587505439d9e61796f5259d` | repo, iCloud | zip integrity ✓ |

### Snapshot contents (20260616T224207Z) — prod row counts
Tables: `displayAnalytics` 4048 · `dailySnapshots` 124 · `menuArchive` 122 · `menuItems` 28 · `categories` 7 · `siteSettings` 7 · `analyticsAggregates` 6 · `displayLayouts` 3 · `customerOrders` 1 · `displayVersions` 1 · (empty: cateringMenus, eventPackages, schoolMeals, syncState, themePresets) · **17 stored files (images)**.

## ⚠ Migration risk recorded from this snapshot

The **prod schema (cheery-setter-27) ≠ the unified `packages/backend` schema.** A naive migration would DROP prod-only tables = data loss. Mapping required before any migrate:

| Prod table (cheery-setter-27) | Rows | Unified target | Note |
|---|---|---|---|
| `categories` | 7 | `categories` | direct-ish |
| `menuItems` | 28 | `menuItems` | direct-ish |
| `siteSettings` | 7 | `settings` | rename/map |
| `customerOrders` | 1 | `orders` + `orderItems` | split |
| `displayAnalytics` | 4048 | **none yet** | preserve — historical telemetry |
| `dailySnapshots` | 124 | **none yet** | preserve — historical |
| `menuArchive` | 122 | **none yet** | preserve — historical |
| `displayLayouts` / `displayVersions` | 3 / 1 | **none yet** | menu-app display system |
| `analyticsAggregates` | 6 | **none yet** | preserve |
| _storage (17 files) | — | media / `_storage` | map image refs |

Unified-only tables with NO prod source (new features, start empty): `media`, `floorPlans`, `tables`, `tableSessions`, `qrCodes`, `payments`, `reservations`, `adminUsers`, `adminSessions`, `orderSequences`.

**Implication:** the unified schema must either grow homes for the prod-only tables (displayAnalytics, dailySnapshots, menuArchive, displayLayouts/Versions, analyticsAggregates) or keep them as preserved archive tables — otherwise migrating loses 4048+124+122+... real rows.
