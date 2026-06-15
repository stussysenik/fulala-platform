# Fulala — Unified Platform (Turborepo)

One monorepo for the Fulala restaurant platform: the public website, the live
menu, QR ordering, admin, and (incrementally) a staff control center — all on a
single Convex backend and a shared design system.

> **Status:** Phase 0 (monorepo foundation). Localhost-only. **No production
> deploys.** See `openspec/changes/establish-unified-platform/tasks.md` for the
> 9-phase plan and `docs/ARCHITECTURE.md` for how it all fits together.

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

Both apps talk to a **local, isolated** Convex deployment on `127.0.0.1:3210`.
Nothing points at production (the old `cheery-setter-27` link was severed — see
finding F1). Provision a local backend **without a cloud account**:

```bash
cd apps/web-menu
npx convex dev            # choose: "Start without an account (run Convex locally)"
```

This downloads a local Convex backend and writes the real `CONVEX_DEPLOYMENT` /
URL into `apps/web-menu/.env.local`. Leave it running (it serves on
`127.0.0.1:3210` and watches `convex/`). Repeat for `apps/web-site` if you want
its backend functions live too.

> Production data seeding (from owner exports) is **Phase 2**, not now.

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
