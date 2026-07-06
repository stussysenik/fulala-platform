## Why

Localhost (the dev backend `fleet-corgi-5`) must show **exactly** what customers see on
`menu.fulala.cz` — same dishes, same prices, same photos, down to the bytes. Getting
there this session exposed two failure modes that cost real time and must never recur:

1. **The decoy source.** This project's Convex `--prod` binding — and the dashboard
   "Production" view — resolve to **`tremendous-herring-890`**, an empty seed **decoy**,
   NOT the deployment serving `menu.fulala.cz`. Verified 2026-07-06:
   `npx convex env get CONVEX_CLOUD_URL --prod` → `tremendous-herring-890`, while
   `menu.fulala.cz`'s HTML preconnects `cheery-setter-27`. Mirroring/verifying against
   `--prod` produces a page that looks plausible but is wrong (5 clean-named noodles vs
   the real 7 `(In-soup or Tossed)` noodles).

2. **No objective gate.** "Looks right" is not proof. Two deployments can differ in one
   price, one renamed dish, or one swapped photo and still pass a glance. The only
   production-grade answer is a **byte-level hash** of what the customer sees, compared
   between localhost and the live backend, that either matches or names the exact drift.

Content and image bytes were manually verified to match this session (per-category diff +
per-image SHA-256, `BYTES DIFFER: 0`), but that verification lives only in a shell
transcript. This change makes it a **committed, re-runnable gate**.

## What Changes

- **NEW `menu-data-parity`** — a capability that defines localhost as a byte-verified
  mirror of the real `menu.fulala.cz` backend, and ships the tool that proves it:
  - A committed **parity script** (`scripts/menu-parity.mjs`) that builds a canonical
    **manifest hash** over customer-visible bytes — every `menuItems` / `categories` /
    `siteSettings` field plus every referenced image's raw bytes — for two deployments
    and asserts they are **identical**, or prints the exact per-row / per-image drift.
  - The script's **source of truth is `cheery-setter-27`, queried directly by URL/HTTP**
    (the public `/api/query` endpoint the browser uses). `--prod` and the dashboard
    "Production" view are **forbidden** as the parity source — they point at the decoy.
  - Canonicalization excludes Convex-internal `_id` / `_creationTime` (deployment-local
    by construction — dev reassigns them when mirroring to avoid table-number
    collisions) and sorts rows by a stable natural key so tie-ordered rows (e.g. two
    drinks at `sortOrder=1.0`) don't register as false drift. Parity is defined over
    **bytes a customer or TV can see**, not internal storage identity.
  - Localhost images are the app's **static assets**; the gate hashes the local static
    file against the live-served bytes, so a swapped or stale photo fails the gate.

- **Mirror method is pinned** — restoring live content into dev uses **per-table import
  with `_id`/`_creationTime` stripped** and `menuItems.categoryId` **remapped by category
  name**, never a full-snapshot `--replace` (blocked by table-number collision with the
  ordering tables this platform added) and never `--replace-all` (wipes the four-role
  logins + seeded tables). Ordering test data (`customerOrders`, `orderLedger`, `tables`,
  `qrCodes`, `adminUsers`) is preserved — it is new this release and dev-owned.

## Impact

- Affected specs: **NEW** `menu-data-parity`.
- Affected code: **NEW** `scripts/menu-parity.mjs`; docs pointer in `docs/DEPLOYMENTS.md`.
- No production writes. The gate is read-only against both deployments; the mirror writes
  only to dev `fleet-corgi-5`. `cheery-setter-27` is never written by this change.
- Relationship: complements `cutover-live-domains-to-monorepo` (which pins the *frontends*
  at `cheery-setter-27`); this pins *dev data parity* against that same real backend and
  makes the decoy trap impossible to fall into unknowingly.
