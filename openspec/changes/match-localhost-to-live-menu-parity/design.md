## Context

Two Convex deployments hold "menu" data in this team, plus a decoy:

| Deployment | Role | menu.fulala.cz? | Notes |
| --- | --- | --- | --- |
| `cheery-setter-27` | **real prod** | ✅ yes (HTML preconnect) | 28 items / 7 categories; source of truth |
| `fleet-corgi-5` | dev | no (localhost) | mirror target; also holds ordering test data |
| `tremendous-herring-890` | **decoy** | ❌ no | what `--prod` wrongly resolves to; 11 seed items |

The parity gate exists to make "localhost == menu.fulala.cz" an objective, re-runnable
fact rather than a visual impression.

## Goals / Non-Goals

**Goals**
- A single command that answers **1/0**: does localhost serve byte-identical
  customer-visible menu data + images to the real `menu.fulala.cz` backend?
- On failure, print the **exact drift** (which row, which field, which image).
- Make the decoy source structurally un-selectable (source pinned to `cheery-setter-27`
  by URL; `--prod` refused).

**Non-Goals**
- Byte-matching Convex-internal `_id` / `_creationTime`. These are deployment-local by
  construction: the mirror strips and reassigns them to avoid table-number collisions,
  so they *cannot* match and are invisible to customers. Parity is a property of the
  **rendered/served bytes**, not storage identity.
- Rendered-pixel screenshot diffing. Image *bytes* are hashed at the source; how the
  browser paints identical bytes is a frontend concern, not a data-parity concern.
- Mirroring signage-history/analytics tables (`displayVersions`, `displayAnalytics`,
  `dailySnapshots`) — not customer-facing menu content.

## Decisions

### Canonical manifest hash
For a deployment D and each parity table T ∈ {`menuItems`, `categories`, `siteSettings`}:
1. Fetch all rows (dev: local export/HTTP; live: `cheery-setter-27` `/api/query`).
2. Drop `_id`, `_creationTime`. Replace any `categoryId` with the **category name** it
   points to (names are the stable cross-deployment key; `_id`s differ by construction).
3. Serialize each row as JSON with **sorted keys**; hash → per-row digest.
4. Sort per-row digests by a **stable natural key** (`name|price|sortOrder`, then the
   digest) so tie-ordered rows don't reorder between deployments.
5. `manifestContent(D)` = SHA-256 over the concatenated sorted digests per table.

For images: collect every `imageUrl` referenced by `menuItems`. For a **file path**
(`/images/...`), hash the raw bytes served by the live backend's origin AND the local
static file; for a **`data:` URI**, its bytes are already inside the row (covered by
content). `manifestImages(D)` = SHA-256 over the sorted `path → sha256(bytes)` list.

`manifest(D)` = SHA-256(`manifestContent(D)` + `manifestImages(D)`).
**Parity holds ⇔ `manifest(dev) == manifest(live)`.**

### `imageUrl` is a pointer, not customer bytes
Live serves item photos from **Convex storage**: `resolveImageUrl` (`convex/menu.ts`)
returns `ctx.storage.getUrl(imageStorageId)` when set, else the stored `imageUrl`. So on
live, `imageUrl` is a `…convex.cloud/api/storage/<uuid>` URL whose host is
deployment-specific — it can **never** string-match another deployment, even with
identical bytes. Therefore the gate treats `imageUrl` as a resolvable pointer: it
**resolves each item's `imageUrl` to bytes** (fetch for http/storage, read for static,
inline for data-URI) and hashes the bytes. To make dev match, dev's `menuItems` are
rebuilt from live's `getMenuItems` output with the resolved storage `imageUrl` kept and
`imageStorageId` dropped — dev then serves the identical bytes cross-origin from live
storage. (The old backup zip's static paths were stale AND wrong — one file reused across
different dishes — which is the "pictures drifting" the gate finally caught.)

### Source pinning (anti-decoy)
The live side is addressed **only** as `https://cheery-setter-27.convex.cloud` (a
constant in the script), via the unauthenticated `POST /api/query` endpoint the browser
uses. The script never calls `--prod` and errors if asked to use a deployment whose URL
resolves to `tremendous-herring-890`.

### Mirror method (how dev is made to match)
Per-table `convex import --table T --replace --format jsonLines` with `_id`/
`_creationTime` stripped and `categoryId` remapped by name. Rationale:
- Full-snapshot `--replace` fails: **table-number collision** — live's table numbers
  clash with the ordering tables (`floorPlans`, `tables`, …) dev added this release.
- `--replace-all` is refused: it deletes tables absent from the import (the four-role
  logins, seeded tables, QR codes, order ledger).
- Stripping `_id` lets dev assign IDs in its own number space; remapping `categoryId` by
  name keeps the `menuItems → categories` join intact.

## Risks / Trade-offs

- **Live edits after mirror re-open drift.** The gate is a point-in-time check; run it
  after any prod menu edit. Mitigation: the script is fast and idempotent.
- **`data:`-URI images ride inside content.** Acceptable — they are literally the row's
  bytes, so content parity already covers them.
- **Origin image fetch vs CDN.** Hash the bytes the origin serves for a path; a CDN that
  transcodes could differ from static bytes. Mitigation: fetch with no transform params;
  if a transform layer is added later, hash the same layer on both sides.
