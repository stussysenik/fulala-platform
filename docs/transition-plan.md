# Transition Plan — three apps → one unified app

> Goal: `apps/web` (the unified SvelteKit app) becomes the single deployable,
> served by the `fulala-platform` Vercel project, owning both `menu.fulala.cz` and
> `fulala.cz`. The two legacy apps (`web-menu`, `web-site`) run in parallel until
> each of their routes is proven in the unified app, then get archived.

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
| Domain re-points | | ✅ (dashboard) |
| Prod Convex schema changes | | ✅ (deploy key) |

## Current project map (verified)

| Vercel project | Root | Framework | Prod domain | Deploys |
|----------------|------|-----------|-------------|---------|
| `fulala-live-menu` | `apps/web-menu` | SvelteKit | `menu.fulala.cz` | ✅ green |
| `fulala-public` | `apps/web-site` | SvelteKit | `www.fulala.cz` | ✅ green |
| `fulala-platform` | `.` ❌ | `Other` ❌ | `fulala-platform-senik.vercel.app` | ❌ all error |

Target names: `menu.fulala.cz`, `fulala.cz`, `fulala-platform`.
