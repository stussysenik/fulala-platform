# Fulala — Unified Platform (Turborepo)

One monorepo for the Fulala restaurant platform: the public website
(`fulala.cz`), the live menu (`fulala.cz/menu`), QR ordering, admin, and TV
displays — **all on ONE Convex backend** (`packages/backend`) and a shared
design system.

> **Why this repo exists:** Fulala used to run on **three** separate Convex
> databases (one for the menu, one for the site, one half-built draft). We are
> collapsing them into **one Convex project** whose schema is the **superset** of
> all three. See **`docs/DATABASE.md`** for the table-by-table map and
> `docs/ARCHITECTURE.md` for the full design.

> **Status:** Foundation + unified schema. Localhost-only. **No production
> deploys.** See `openspec/changes/establish-unified-platform/tasks.md` for the
> phased plan.

## Layout

```
apps/
  web-menu/    # fulala.cz/menu  (SvelteKit) — live menu + TV + QR ordering UI
  web-site/    # fulala.cz       (SvelteKit) — marketing + reservations + admin
packages/
  backend/     # THE Convex project — canonical superset schema + functions + auth
  domain/      # @fulala/domain — pure TS: pricing, VAT, order/session machines
  config/      # shared strict tsconfig + UnoCSS config
docs/
  DATABASE.md     # the 3-DBs-into-1 superset + reconciliation + migration map
  ARCHITECTURE.md # canonical "how it works" (state/sync/storage layers)
openspec/      # the change proposal + capability specs + phased tasks
```

> The two apps still contain legacy `convex/` folders (`apps/*/convex`). Those
> are the **old** per-app backends and are being retired — `packages/backend` is
> the one that counts. Don't add new tables there.

## Prerequisites

- Node ≥ 22
- pnpm (via Corepack): `corepack enable && corepack prepare pnpm@9.15.0 --activate`

## Install

```bash
pnpm install
```

## Local Convex backend (one-time)

There is **one** backend now: `packages/backend`. Both apps talk to it on a
**local, isolated** deployment (`127.0.0.1:3210`). Nothing points at production
(the old `cheery-setter-27` link was severed — finding F1). Provision it **without
a cloud account**:

```bash
cd packages/backend
npx convex dev            # choose: "Start without an account (run Convex locally)"
```

This downloads a local Convex backend, pushes the unified schema + functions, and
writes the real `CONVEX_DEPLOYMENT` / URL into `packages/backend/.env.local`.
Leave it running (it serves on `127.0.0.1:3210` and watches `convex/`). Then seed
a demo dataset:

```bash
pnpm --filter @fulala/backend seed     # idempotent local demo data
```

Point the apps at it by setting `PUBLIC_CONVEX_URL=http://127.0.0.1:3210` in
`apps/web-menu/.env.local` and `apps/web-site/.env.local`.

> Production data migration (export each old deployment → reshape → load) is a
> later, owner-run phase. See `docs/DATABASE.md`.

## Run the apps (localhost)

```bash
pnpm dev            # both apps via Turborepo
pnpm dev:menu       # just web-menu  -> http://localhost:5180
pnpm dev:site       # just web-site  -> http://localhost:5181
```

`web-site` embeds `web-menu` via iframe (`PUBLIC_LIVE_MENU_URL`), so run both for
the full experience.

## Other commands

```bash
pnpm build          # production build of both apps (no deploy)
pnpm check          # svelte-check / typecheck
pnpm test           # per-app test suites
```

## Guardrails

- **No production deploys** from this repo while the platform is being unified.
- `.env*` and `backups/` are gitignored — never commit secrets or prod data dumps.
- Localhost must be **owner-validated** before advancing past each phase.
