# WS4 Cutover Runbook — repoint `web-site` to the canonical backend

> ### ⚠️ Partially superseded (2026-07-06) — read [`DEPLOYMENTS.md`](DEPLOYMENTS.md) first
> This runbook predates the ground-truth discovery. Two things it says are now **inverted**:
> **(1)** `cheery-setter-27` is **not** "a live deployment to never touch" — it **is** the real
> backend and the cutover *target* (write to it **additively**, via its deploy key).
> **(2)** Step 5's "**new** prod deployment / new Vercel project" is the wrong reflex — the
> plan is to **re-point the two existing Vercel projects** at the monorepo (branch `main`).
> The web-site→canonical-`api` code half below is still valid; for deploy/prod steps,
> [`DEPLOYMENTS.md`](DEPLOYMENTS.md) is canonical. `jovial-perch-285` is a stale name — ignore it.

> **Status.** The *code* half of WS4 is landed (commit `cdfd10d`): `web-site` no
> longer owns a backend — it consumes `apps/web-menu`'s canonical Convex `api`
> directly and its duplicate commerce surfaces are retired. What remains below is
> **operator-run**: it needs your credentials, the running deployments, and a
> maintenance window. Run top to bottom; do not skip the guards.

## Safety guards (read first)

- **`web-site` must NEVER run `npx convex dev` / `convex deploy`.** It has no
  `convex/` folder; `web-menu` is the single source of truth. A stray push from
  `web-site` would clobber canonical functions.
- **Never touch the live deployments:** `cheery-setter-27`, `jovial-perch-285`,
  or the Vercel projects `fulala-public` / `fulala-live-menu`. This cutover only
  ever writes to `fleet-corgi-5` (dev) and, in Step 5, a **new** prod deployment.
- **CMS data import is append-only.** Canonical already holds the 6 CMS tables
  (`media`, `galleryItems`, `storyContent`, `reservations`, `adminUsers`,
  `adminSessions`). Importing old data must **append**, never `--replace`.
- **Snapshot before you import** (Step 3a). That zip is your rollback.

## Canonical coordinates

| | deployment | runtime URL |
|---|---|---|
| Canonical (dev) | `dev:fleet-corgi-5` | `https://fleet-corgi-5.convex.cloud` (`.site`) |
| Old web-site (local) | `local:local-senik-fulala_platform_site` | `http://127.0.0.1:3214` |

---

## Step 1 — Repoint `apps/web-site/.env.local` → canonical

`web-site` only needs the **public** URLs at runtime. Remove `CONVEX_DEPLOYMENT`
entirely (there is nothing to `convex dev` against, and its absence is the guard
that prevents an accidental push).

```dotenv
# web-site connects to the canonical backend (web-menu's deployment) at runtime.
# It owns NO Convex deployment — do not add CONVEX_DEPLOYMENT here.
PUBLIC_CONVEX_URL=https://fleet-corgi-5.convex.cloud
PUBLIC_CONVEX_SITE_URL=https://fleet-corgi-5.convex.site
```

## Step 2 — Confirm the code cutover (already landed)

```bash
pnpm --filter @fulala/web-site check   # expect: 0 ERRORS (was 48 pre-cutover)
pnpm lint                              # expect: 0 errors (warnings only)
```

Both are green as of `cdfd10d`. If they are not, stop — something drifted.

## Step 3 — Migrate CMS data from `:3214` → `fleet-corgi-5`

> Run these from `apps/web-menu` (it has the Convex CLI wired). Set
> `CONVEX_DEPLOYMENT` inline per command so each targets the right deployment.

```bash
cd apps/web-menu

# 3a. SNAPSHOT canonical first (rollback insurance), blobs included.
CONVEX_DEPLOYMENT=dev:fleet-corgi-5 \
  npx convex export --include-file-storage \
  --path ../../backups/fleet-corgi-5_pre-cms-import.zip

# 3b. Export old web-site CMS data WITH blobs.
#     (Start the old local backend first if it isn't already running — the
#      :3214 deployment must be up for the export to read file storage.)
CONVEX_DEPLOYMENT=local:local-senik-fulala_platform_site \
  npx convex export --include-file-storage \
  --path ../../backups/web-site-cms.zip
```

**3c. Import ONLY the CMS tables, appending.** Import the four content tables —
`media`, `galleryItems`, `storyContent`, `reservations` — and **nothing else**.
Do **not** import any commerce table (`menu`, `categories`, `orders`, `tables`,
`qrCodes`, `floorPlans`): web-menu owns those and they have a different shape.

```bash
# Verify the exact flags for your CLI version before running:
CONVEX_DEPLOYMENT=dev:fleet-corgi-5 npx convex import --help

# Then, per CMS table, append from the snapshot (do NOT pass --replace):
CONVEX_DEPLOYMENT=dev:fleet-corgi-5 \
  npx convex import --append --table media        ../../backups/web-site-cms.zip
# repeat for: galleryItems, storyContent, reservations
```

> If your CLI version cannot import a single table out of a full-snapshot zip,
> extract the per-table JSONL from the zip and import that file with `--table`.
> Whatever the mechanism: **append**, CMS tables only, canonical untouched.

If anything looks wrong, restore from `fleet-corgi-5_pre-cms-import.zip`.

## Step 4 — Verify both apps on the one backend (localhost)

```bash
pnpm dev:menu                              # web-menu  → :5173 (canonical)
pnpm --filter @fulala/web-site dev         # web-site  → its port (canonical)
```

Browser-verify with a **clean console** on both:

- **web-site** `/gallery` renders imported images · `/reservations` create books a
  slot · `/admin/gallery`, `/admin/media`, `/admin/reservations` CRUD round-trips
  against canonical · table-assignment dropdown lists canonical tables.
- **web-menu** unaffected: `/`, `/tv-*`, `/admin/board`, `/admin/seating` still green.

> **Known gap (not this cutover):** `web-site`'s admin login is still
> demo-hardcoded credentials (`admin/login/+page.server.ts`), not Convex-wired.
> Wire it to canonical `auth.login` (+ the WS5 PBKDF2 path) **before** exposing
> the web-site admin publicly.

## Step 5 — Deploy (Convex prod + isolated Vercel)

```bash
cd apps/web-menu
npx convex deploy        # promotes fulala-platform-menu to a Convex PROD deployment
# GUARD: this must create/target a NEW prod deployment — never cheery-setter-27
#        or jovial-perch-285 (live).
```

Then, in Vercel (team `senik`):

1. Create a **new** project `fulala-platform` — never reuse `fulala-public` /
   `fulala-live-menu`.
2. Both apps already use `@sveltejs/adapter-vercel`.
3. Set env per app: `PUBLIC_CONVEX_URL` / `PUBLIC_CONVEX_SITE_URL` = the **prod**
   Convex URLs from `convex deploy`. For `web-site`, also set
   `PUBLIC_LIVE_MENU_URL` to the deployed web-menu origin (the `/menu` iframe).
4. Deploy **preview → smoke test → promote to production**.

## Step 6 — Decommission old `:3214` — only after Step 4/5 verified

Retire `fulala-platform-site` (`local-senik-fulala_platform_site`). Keep the
`web-site-cms.zip` export and the pre-import snapshot archived.
