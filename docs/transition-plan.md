# Transition Plan — three apps → one unified app

> Goal: `apps/web` (the unified SvelteKit app) becomes the single deployable,
> served by the `fulala-platform` Vercel project, owning both `menu.fulala.cz` and
> `fulala.cz`. The two legacy apps (`web-menu`, `web-site`) run in parallel until
> each of their routes is proven in the unified app, then get archived.

## Current execution status (2026-09-14, branch `feat/hybrid-local-backend`)

- **Phase 0** — baseline green (typecheck/lint/unit) ✅
- **Phase 1** — ✅ fully done (2026-09-14):
  - Code: `apps/web/vite-local-backend.ts` created, `vite.config.ts` wires
    `localBackendPlugin()`. Unified app builds clean on both `VITE_BACKEND=convex`
    (no-op) and `VITE_BACKEND=local`.
  - Gate cleared (user): `fulala-platform` Root `.` → `apps/web`, framework `Other`
    → SvelteKit. Verified via `vercel project inspect`. Next push builds.
- **Phase 2** — ✅ fully done (2026-09-14):
  - Code: `packages/local-db` on `@libsql/client`, driver-agnostic.
  - Operational: Turso DB `fulala-dev` created (aws-eu-west-1), schema + seed
    (9 categories, 81 items, 12 tables) pushed. Credentials in `.env.local`
    (git-crypt encrypted on commit).
  - `src/env.ts` loader added: `db:push`/`db:seed` read `TURSO_*` from the
    repo-root `.env.local` (Node's `--env-file` can't parse that file — it has
    multi-line PostHog values). `process.env` still wins for overrides.
  - `client.ts`/`push.ts` typecheck clean; `local-api` picks up the wired client.
- **Phase 3** — ✅ already done (verified 2026-09-14): projects already named after
  domains (`menu.fulala.cz`, `fulala.cz`, `fulala-platform`); production URLs
  resolve to `menu.fulala.cz` and `www.fulala.cz`. No rename needed.
- **Phase 4** — ✅ structurally complete (verified 2026-09-14): every route from both
  legacy apps already exists in `apps/web`, grouped into layout namespaces:
  - `/admin/*` (31 files) — full admin suite
  - `/(guest)/*` — ordering, table token, preview, canvas-demo
  - `/(public)/*` — contact, gallery, menu, reservations, story (2546 lines)
  - `/(tv-portrait)/*` — tv-info, tv-dumplings, tv-noodles, tv-drinks, [slug]
  - Unified app builds clean on both backends.
  - **Parity fix (2026-09-14):** created `apps/web/.env.local` with `VITE_CONVEX_URL`
    pointing at the same prod Convex as `web-menu` (`cheery-setter-27`), so the
    unified app's TV/ordering routes serve identical data. (git-crypt pattern
    `.env.local` covers it — encrypts on commit.)
  - **Remaining: prove each route on a Vercel preview** (deploy `fulala-platform`
    + smoke-test) before any domain moves.
- **Phase 5–6** — not started (archive + domain cutover; Convex consolidation).

## Invariants (never broken)

1. **Production Convex (`cheery-setter-27`) stays live.** `menu.fulala.cz/tv-info`,
   `/tv-dumplings`, `/tv-noodles`, `/tv-drinks` are in front of customers *now*.
2. **All three SvelteKit apps run simultaneously** during the transition. Each
   gets its own Vercel preview deployment.
3. **Git history + code are always preserved.** Archive (`git mv` to
   `apps/_archive/`), never delete.
4. **Backend split (D24):** Convex = production realtime backend. Drizzle +
   Turso = local/MVP dev backend. The `VITE_BACKEND` vite plugin swaps them with
   zero UI changes.

## Direction

- **Endgame:** `fulala-platform` (Root `apps/web`) is the one Vercel project
  serving both domains. The two legacy projects are retired *after* the unified
  app proves each route.
- **Migration is gradual**, route-group by route-group, each proven on a preview
  before any domain moves. No big-bang.
- **State libs (effect / xstate / rxjs)** become the coding standard as code is
  touched — no blanket refactor. New async → Effect, stateful flow → xstate,
  live stream → rxjs.

## Phases

| Phase | Goal | Commits | Risk to prod |
|-------|------|---------|--------------|
| 0 Baseline | Green gate on `main` — typecheck, unit, lint — the rollback baseline | 1–2 | none |
| 1 ⭐ Unblock unified | `fulala-platform` builds + runs on local backend (not prod Convex) | 2–3 | none |
| 2 Turso dev backend | local-db → `@libsql/client` → Turso cloud (D24 tasks §1) | 4–6 | none |
| 3 Vercel identity | Rename legacy projects to match domains; docs reflect reality | 1 | preview slugs only |
| 4 Route migration | Move route groups into `apps/web`, prove each on a preview | 5–10 | none (domains stay until proven) |
| 5 Archive + cutover | `git mv` legacy apps → `apps/_archive/`; re-point domains | 2–3 | **you** (domain re-point) |
| 6 Convex consolidation | Single prod Convex deployment; retire dev mirror | 2–4 | **you** (prod schema) |
| **Total** | | **~17–29** | |

Phase 1 is the gate everything else depends on.

## Phase 1 detail (the current blocker)

`fulala-platform` is set to Root `.` (repo root) + framework `Other`, so every
deploy runs the root build and errors. `apps/web/vercel.json` already has the
correct config (`buildCommand: pnpm --filter @fulala/web build`) but is ignored
because the project Root is `.`.

- **Root `.` → `apps/framework`, framework `Other` → SvelteKit** — Vercel
  dashboard, Project → Settings → General. (CLI/API cannot do this.)
- **Wire `apps/web` to the local backend** — add `localBackendPlugin` +
  `VITE_BACKEND` handling to `apps/web/vite.config.ts` (modeled on
  `apps/web-menu/vite-local-backend.ts`). Code change.

## RACI — who does what

| Task | Claude (CLI/code/docs) | You (dashboard/prod) |
|------|------------------------|----------------------|
| Gates, code, docs, plan | ✅ | |
| Vercel project renames | ✅ (CLI) | |
| `fulala-platform` root + framework | | ✅ (dashboard) |
| `fulala-platform` env vars (`VITE_CONVEX_URL`) | | ✅ (dashboard — see below) |
| Domain re-points | | ✅ (dashboard) |
| Prod Convex schema changes | | ✅ (deploy key) |

## Deploy-readiness gap — `fulala-platform` env vars (your step)

`apps/web/.env.local` is git-crypt encrypted **and git-ignored**, so it does NOT
exist on Vercel's build machines. But the unified app's Convex routes (TV signage,
ordering) need `VITE_CONVEX_URL` at build/run time — without it, `getConvexClient()`
throws and those routes 500.

The `fulala-platform` Vercel project currently has **no env vars set** (CLI
`vercel env ls` confirms empty; CLI write path exists but the
`preview`/`production` environment targeting is fiddly — dashboard is faster).

**You:** Vercel dashboard → `fulala-platform` → Settings → Environment Variables →
add `VITE_CONVEX_URL` (value = the same Convex URL as web-menu's
`PUBLIC_CONVEX_URL` — the `cheery-setter-27` deployment) for **Production** and
**Preview**. `VITE_` vars are public (visible to clients) — that's correct here,
it's just a deployment URL, not a secret. Once set, push the
`feat/hybrid-local-backend` branch and the `fulala-platform` preview goes green.

## Current project map (verified 2026-09-14)

| Vercel project | Root | Framework | Prod domain | Status |
|----------------|------|-----------|-------------|--------|
| `menu.fulala.cz` | `apps/web-menu` | SvelteKit | `menu.fulala.cz` | ✅ live (customers) |
| `fulala.cz` | `apps/web-site` | SvelteKit | `www.fulala.cz` | ✅ live |
| `fulala-platform` | `apps/web` | SvelteKit | `fulala-platform-senik.vercel.app` | ✅ builds (gate cleared; next push goes green) |

All three named correctly — Phase 3 renames were already in place. Endgame: retire
`menu.fulala.cz` and `fulala.cz` projects after `fulala-platform` proves each route.
