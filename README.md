# Fulala — Unified Platform (Turborepo)

[![CI](https://github.com/stussysenik/fulala-platform/actions/workflows/ci.yml/badge.svg)](https://github.com/stussysenik/fulala-platform/actions/workflows/ci.yml)
[![Svelte 5](https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white)](https://svelte.dev)
[![SvelteKit 2](https://img.shields.io/badge/SvelteKit-2-FF3E00?logo=svelte&logoColor=white)](https://kit.svelte.dev)
[![Convex](https://img.shields.io/badge/Convex-backend-EE342F?logo=convex&logoColor=white)](https://convex.dev)
[![UnoCSS](https://img.shields.io/badge/UnoCSS-66-18181B?logo=unocss&logoColor=white)](https://unocss.dev)
[![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite 7](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)](https://vite.dev)
[![Turborepo 2](https://img.shields.io/badge/Turborepo-2-EF4444?logo=turborepo&logoColor=white)](https://turbo.build/repo)
[![pnpm 9.15](https://img.shields.io/badge/pnpm-9.15-F69220?logo=pnpm&logoColor=white)](https://pnpm.io)

One monorepo for the Fulala restaurant platform: the public website, the live
menu, QR ordering, admin, and (incrementally) a staff control center — all on a
single Convex backend and a shared design system.

> **Status:** Foundation + storefront + seating/QR + ordering board built and
> verified on localhost; production deploy approved (isolated, see below).
> Milestones **A** (UnoCSS storefront) and **B** (seating + crypto QR) are done;
> **C/D** (per-table ordering + KDS board) are functional and being finished.
> See `openspec/changes/establish-unified-platform/tasks.md` for the live
> checklist and `docs/ARCHITECTURE.md` for how it all fits together.

## Backend consolidation — web-site → one Convex backend (live tracker)

> **This section is the source of truth for the consolidation effort.** Update it
> as state changes — do not let progress live only in chat recaps.
>
> **Governing OpenSpec change:** `openspec/changes/launch-four-role-ordering`
> (`openspec show launch-four-role-ordering`) — the consolidation is now one workstream
> inside the broader "production-launch the four-role ordering platform" change
> (auth/roles · order lifecycle · payments · consolidation · deploy). The ordered task
> list lives there; this section stays the human-readable past/present/next summary.

**Goal (decision):** ONE centralized Convex backend. `apps/web-menu`'s cloud dev
deployment **`dev:fleet-corgi-5`** is canonical. The web-menu / web-site / prod DB
split is *drift to eliminate, never the design*. Chosen path: **B — repoint
web-site at `fleet-corgi-5` and rewrite its routes to call the canonical API
directly** (no permanent shim/translation layer).

> ### 🔑 Deployment topology — ground truth (verified 2026-07-06)
> A `convex deploy --dry-run` finally exposed the wiring that caused months of churn.
> The names are misleading; **this is what is actually true:**
>
> | Convex deployment | Real identity | Holds | Reach it by |
> |---|---|---|---|
> | **`cheery-setter-27`** | **DEV** of project **`live-menu-fulala`** (`dev/senik`) | the REAL 28-item menu; **serves `menu.fulala.cz`** | its **deploy key** only — `dev:cheery-setter-27\|…` in root `.env.local` as `CONVEX_DEPLOYMENT_KEY` (CLI env var = `CONVEX_DEPLOY_KEY`) |
> | `wonderful-corgi-915` | **PROD** of `live-menu-fulala` | empty (0 items) | a bare `npx convex deploy` mis-lands here / at the decoy |
> | `tremendous-herring-890` | **PROD** of `fulala-platform-menu` | empty seed **decoy** | `--prod` + dashboard "Production" resolve here — **never trust them** |
> | `fleet-corgi-5` | **DEV** of `fulala-platform-menu` | local-dev mirror (28 after mirror) | `.env.local` `CONVEX_DEPLOYMENT=dev:fleet-corgi-5` |
>
> **The trap:** *no project's `production` slot points at the real data* — it lives on a
> per-developer **dev** deployment (`cheery-setter-27`), so `convex deploy` and `--prod`
> both aim at empty deployments. The only deterministic way onto the live backend is its
> deploy key.
>
> **Done 2026-07-06:** consolidated monorepo functions (`auth`/`orders`/CMS, **additive**)
> deployed to `cheery-setter-27` via the deploy key — `auth:login` present, menu still 28,
> no data touched. **Follow-up (separate change):** re-home this data onto a true
> *production* deployment so live traffic isn't served off a dev deployment.

**Where each app points today**
- `apps/web-menu` → `dev:fleet-corgi-5` (canonical, cloud dev)
- `apps/web-site` → `local:local-senik-fulala_platform_site` (old `:3214`, intact & recoverable)

### Past — done
- Added 6 CMS tables to `fleet-corgi-5` schema, **additively** (no canonical table
  touched): `media`, `storyContent`, `galleryItems`, `reservations`, `adminUsers`,
  `adminSessions`.
- Merged web-site's 5 CMS function modules into `apps/web-menu/convex` and pushed
  them to the `fleet-corgi-5` cloud dev deployment: `media`, `story`, `gallery`,
  `reservations`, `auth`. These are **identical** to web-site's versions → work the
  instant web-site repoints. **Committed** (`2b1221d`).

**Landed since (production-launch push, all verified on `fleet-corgi-5`):**
- **WS1 — four-role auth**: real `adminUsers`/`adminSessions` login carrying
  `owner | manager | waiter | kitchen`; `requireRole` guards on every mutating
  staff/admin function; guest order path left open. Route guards + role-filtered nav.
- **Bilingual CZ/EN** across customer, TV, and all 17 admin pages + components.
- **WS2 — order lifecycle**: `ALLOWED_TRANSITIONS` enforced server-side via a
  `projectStatus` adapter inside `submitOrder`/`kds.advance`/`kds.complete`; new
  `cancelOrder(reason)` (waiter+) with a ledger event. `scripts/verify-lifecycle.mjs` 15/15.
- **WS3 — payments**: `markCashPaid` (manager+) and `refundOrder` action (manager+,
  Stripe refund for card / till hand-back for cash) → idempotent `markRefunded`;
  state surfaced on the order tracker + board. `scripts/verify-payments.mjs` 17/17.
- **Admin cmd+K**: command palette (role-filtered nav + actions, fuzzy search,
  full keyboard control) + bottom command bar; admin rendered client-side
  (`+layout.ts` `ssr=false`, which also fixed the `/admin/login` SSR 500).
- **WS5/F4 — password hashing**: PBKDF2-HMAC-SHA256 (salted, 210k iters) replacing
  unsalted SHA-256, with transparent legacy→PBKDF2 upgrade on login.

### WS4 — web-site strangler cutover (code half **landed**, `cdfd10d`)
Decision: **retire** web-site's duplicate commerce surfaces (design D1) rather than
rewrite them — web-menu already owns menu/orders/tables/QR/KDS. web-site now owns
**no backend**: its `$convex` alias points at `../web-menu/convex` and it consumes
the canonical generated `api` directly (single source of truth; web-site must never
`convex dev`/`deploy`).
- **Retired:** `/order/[tableCode]` + admin `{menu,categories,orders,tables,
  tables/floor-plan,qr-codes}` and all of `web-site/convex/`.
- **Kept (CMS, no home in web-menu):** public `/`, `/story`, `/menu`, `/gallery`,
  `/reservations`, `/contact` + admin `{login,gallery,media,reservations}`. CMS
  modules (`media`, `galleryItems`, `storyContent`, `reservations`, `auth`) are
  byte-identical to canonical, so they resolve against `fleet-corgi-5` unchanged.
- **Verify:** `web-site` svelte-check **0 errors** (was 48); oxlint 0 errors.

### Next — operator-run cutover (needs credentials + a maintenance window)
Full commands, in order, with guards: **`docs/WS4-cutover-runbook.md`**.
1. **Repoint** `apps/web-site/.env.local` → `fleet-corgi-5` public URLs (drop
   `CONVEX_DEPLOYMENT` — the guard against an accidental push).
2. ~~Rewrite/retire web-site's shared routes~~ — **done in code** (`cdfd10d`).
3. **Migrate** web-site CMS data into `fleet-corgi-5` by copy (snapshot first;
   export `:3214` with blobs; append CMS tables only; never overwrite canonical).
4. **Verify** both apps on the one backend (localhost, clean console both surfaces).
5. **Deploy** (WS5): `npx convex deploy` → Convex **prod**; new isolated Vercel
   project `fulala-platform` (team `senik`). **Never** touch live
   `fulala-public`/`fulala-live-menu` or `cheery-setter-27`/`jovial-perch-285`.
6. **Decommission** old `fulala-platform-site` (`:3214`) — *keep until verified*.

### Open items
- **web-site admin auth** is still demo-hardcoded credentials (not Convex-wired) —
  wire to canonical `auth.login` + WS5 PBKDF2 before exposing web-site admin.
- The orders/qrCodes mapping questions are **moot** under the retire decision —
  web-menu owns those surfaces; web-site no longer carries them.

## What's built (platform = `apps/web-menu`)

Per design decision **D8**, `apps/web-menu` is the surviving platform app and its
Convex deployment is the single source of truth. Key surfaces:

- **Storefront** `/` + **TV displays** `/tv-noodles` `/tv-dumplings` `/tv-info`
  — UnoCSS engine (`presetWind3` + attributify), overflow-safe, real menu data.
- **Guest scan** `/t/[token]` — opens a crypto-secure, table-scoped session.
- **Admin** (cookie-gated): `/admin/seating` (floor plans, 12 tables, QR
  generate/rotate/deactivate, printable QR sheet), `/admin/board` (live KDS:
  New → Preparing → Ready → Served with aging cues).

## Admin / staff login

Go to **`/admin/login`** and sign in with **email + password**. Four roles
(owner / manager / waiter / kitchen); higher roles include the lower ones' access.

| Email | Password | Role |
| --- | --- | --- |
| `owner@fulala.test` | `owner1234` | owner (full access) |
| `manager@fulala.test` | `manager1234` | manager |
| `waiter@fulala.test` | `waiter1234` | waiter |
| `kitchen@fulala.test` | `kitchen1234` | kitchen |

That's the whole login — no separate password. (Backend: real `adminUsers` with
PBKDF2, the old single shared password is gone.)

> **Where these work:** dev `fleet-corgi-5` today. On prod `cheery-setter-27` the
> `adminUsers` table starts empty, so right after the deploy, create the accounts
> once (owner first bootstraps the rest):
> ```bash
> # from apps/web-menu, pointed at prod
> CONVEX_DEPLOYMENT=prod:cheery-setter-27 npx convex run auth:seedAdmin \
>   '{"email":"owner@fulala.cz","password":"<strong-password>","name":"Owner"}'
> # then, with the returned owner token: auth:createUser for manager/waiter/kitchen
> ```
> For production use real `@fulala.cz` emails + strong passwords, not the test set.

## Layout

```
apps/
  web-menu/    # menu.fulala.cz  (SvelteKit + Convex)  — was fulala-live-menu
  web-site/    # fulala.cz       (SvelteKit + Convex)  — was fulala-public
packages/
  config/      # shared strict tsconfig + UnoCSS config (Phase 8)
docs/          # ARCHITECTURE.md — canonical "how it works"
openspec/      # the change proposal + capability specs + phased tasks
```

## Prerequisites

- Node ≥ 22
- pnpm (via Corepack): `corepack enable && corepack prepare pnpm@9.15.0 --activate`

## Install

```bash
pnpm install
```

## Local Convex backend (one-time, per app)

Each app talks to a **local, isolated** Convex deployment on `127.0.0.1:3210`
(one at a time — local deployments share the port). Nothing points at the live
prod deployments. Provision a local dev deployment under the cloud project:

```bash
cd apps/web-menu
npx convex dev --once --configure=new --dev-deployment local \
  --team senik --project fulala-platform-menu
# then run it persistently while developing:
npx convex dev
```

This writes `CONVEX_DEPLOYMENT` / `PUBLIC_CONVEX_URL` into `.env.local` and serves
on `127.0.0.1:3210`. (web-site uses `--project fulala-platform-site`.)

### Phone-test the QR loop (cloud dev) — `docs/LAUNCH.md`

A local `127.0.0.1` backend is unreachable from a phone (the Convex client runs in
the phone's browser). To scan a real QR code, switch web-menu to a **cloud dev**
deployment of the **`fulala-platform-menu`** project, then tunnel the frontend:

```bash
cd apps/web-menu
npx convex dev --configure        # pick: fulala-platform-menu → cloud deployment
npx convex run seed:seedMenu      # provision once (all idempotent)
npx convex run tables:seedSeating
npx convex run qrCodes:bulkGenerate
npx convex run settings:updateOrderingEnabled '{"enabled": true}'
pnpm dev                          # terminal A — Vite :5173
pnpm dev:tunnel                   # terminal B — prints https://<id>.trycloudflare.com
```

Open the **tunnel URL's** `/admin/seating` (not localhost — codes bake in the origin
you print from) and scan. Sanity-check the backend first:
`CONVEX_URL=https://<slug>.convex.cloud node scripts/verify-qr-loop.mjs`. Full
runbook and traps: **[`docs/LAUNCH.md`](docs/LAUNCH.md)**.

### Provisioning history

- **Cloud projects** (Convex, team `senik`): `fulala-platform-menu` and
  `fulala-platform-site` were created during setup; dev runs against their **local**
  deployments. These are *new* and isolated from the live deployments.
- **Real menu data** was imported read-only from the live menu deployment:
  `CONVEX_DEPLOYMENT=prod:cheery-setter-27 npx convex export --path backups/prod-menu.zip`
  then `npx convex import backups/prod-menu.zip --replace-all`. Local now matches
  live `menu.fulala.cz`. The live sites (`fulala-public`/www.fulala.cz,
  `fulala-live-menu`/menu.fulala.cz) were never written to.
- **Seed seating/QR** once the backend is up:
  `npx convex run tables:seedSeating` then `npx convex run qrCodes:bulkGenerate`.

## Run the apps (localhost)

```bash
pnpm dev            # both apps via Turborepo
pnpm dev:menu       # just web-menu  (Vite picks a free port, e.g. http://localhost:5173)
pnpm dev:site       # just web-site
```

`web-site` embeds `web-menu` via iframe (`PUBLIC_LIVE_MENU_URL`), so run both for
the full experience.

## Other commands

```bash
pnpm build          # production build of both apps (no deploy)
pnpm check          # svelte-check / typecheck
pnpm test           # per-app test suites
```

## Production deploy (Convex Cloud + Vercel) — runbook

Approved (decision **D10**) to a **new, isolated** target. This never touches the
live `fulala-public` / `fulala-live-menu` projects or their old Convex
deployments. Human-in-the-loop step — review before running:

```bash
cd apps/web-menu

# 1. Deploy backend functions to the project's Convex CLOUD (prod) deployment.
#    Prints the prod CONVEX_URL — copy it for step 3.
npx convex deploy

# 2. Seed cloud data (menu import + seating), pointed at the prod deployment:
#    CONVEX_DEPLOYMENT=prod:<name> npx convex import backups/prod-menu.zip --replace-all
#    CONVEX_DEPLOYMENT=prod:<name> npx convex run tables:seedSeating
#    CONVEX_DEPLOYMENT=prod:<name> npx convex run qrCodes:bulkGenerate

# 3. New Vercel project (team senik), with prod env wired:
vercel link --project fulala-platform        # creates it if absent
vercel env add PUBLIC_CONVEX_URL production   # paste the URL from step 1
vercel env add ADMIN_PASSWORD production      # set a STRONG password (see below)
vercel deploy --prod
```

**Before public exposure** (pre-launch hardening, currently open):
- `ADMIN_PASSWORD` is a single shared password hashed with SHA-256 (finding F4).
  Set a strong value and plan to move to per-user Argon2id/scrypt.
- Order VAT is computed at 10% in `convex/orders.ts` (F3) — should be 12% (CZ food).
- The ordering kill-switch ships **off**; enable via `settings.updateOrderingEnabled`.
- Payments/deposits (Milestone E) are not built yet.

## Guardrails

- Production target is **new and isolated**; never write to / redeploy the live
  `fulala-public` or `fulala-live-menu` projects or `cheery-setter-27` /
  `jovial-perch-285`.
- `.env*` and `backups/` are gitignored — never commit secrets or prod data dumps.
- Localhost must be **owner-validated** before each public deploy.
