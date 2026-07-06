## Why

The live domains do **not** serve this monorepo. Verified against Vercel
(team `senik's playground`) on 2026-07-06:

| Live domain | Vercel project | Builds from GitHub repo |
| --- | --- | --- |
| `menu.fulala.cz` | `fulala-live-menu` | `stussysenik/fulala-live-menu` (old standalone) |
| `fulala.cz` / `www` | `fulala-public` | `stussysenik/fulala.cz` (old standalone, **stale** — last deploy predates the WS4 backend consolidation) |
| *(this working copy)* | *(none)* | `stussysenik/fulala-platform` — the Turborepo, **deployed nowhere** |

So the consolidated Turborepo (`apps/web-menu`, `apps/web-site`) that already owns
the canonical Convex backend is invisible to customers: `fulala.cz` still serves a
pre-consolidation site, and `menu.fulala.cz` serves the old single-app repo. This is
the deployment-layer twin of the backend drift finished in `launch-four-role-ordering`
(`unified-backend`) — the code consolidated, the hosting did not follow.

This change makes the live domains serve the monorepo, seamlessly (no customer- or
signage-visible downtime), while preserving deploy history and keeping every old
artifact recoverable.

### Supersedes a prior deploy assumption

`launch-four-role-ordering/proposal.md` proposed *"link the monorepo to a **new
isolated** Vercel project; never touch the live `fulala-public`/`fulala-live-menu`
projects."* That was the blue-green assumption. This change deliberately reverses it:
**re-point the existing projects** instead of creating new ones — because that keeps a
single continuous deploy history and requires zero domain/env re-entry, which better
serves the "keep the history, keep the old sites" goal. Recoverability moves from
"keep an old Vercel project" to "archive the old **repos** + Vercel's per-deployment
immutable URLs + instant rollback." See `design.md`.

## What Changes

- **NEW `deployment-hosting`** — canonical hosting topology: both live domains served
  from the `fulala-platform` monorepo via the **existing** Vercel projects re-pointed
  to it (per-app Root Directory), built through the **pnpm workspace** (not `npm`).
  `fulala.cz/menu` **301-redirects** to `menu.fulala.cz` (redirect, not a proxy — no
  SvelteKit base-path surgery). The two old standalone repos are **GitHub-archived**
  (read-only, not deleted); their prior deployments stay reachable for rollback. The
  cutover is verified on `*.vercel.app` before the live domains are trusted, and the
  re-point is instantly revertible.

- **One centralized prod backend, correctly pinned** — both live frontends point at the
  **single** canonical Convex prod deployment **`cheery-setter-27`** (project renamed to
  `fulala-platform`), which already holds the real menu data and receives the
  consolidated CMS tables. This closes the recurring error where env was mistakenly set
  to dev `fleet-corgi-5` or the empty decoy `tremendous-herring-890`. `apps/web-site`
  owns no backend — it reads the same deployment via web-menu's canonical `api`.
- **Accurate naming** — rename the Convex project `fulala-platform-menu` → `fulala-platform`
  and give the two live Vercel projects platform-accurate names (retiring the legacy
  `fulala-live-menu` / `fulala-public` split and the throwaway `web-menu` / `web-site`
  projects), so the topology reads as one platform, not four fragments.

## Capabilities

### New
- `deployment-hosting`: live domains served from the monorepo via re-pointed existing
  Vercel projects, **git-connected** to the single repo (deploys from `git push`, never
  ad-hoc `vercel` CLI — and the git-less CLI-orphan `web-menu`/`web-site` projects are
  deleted); **one** prod Convex backend (`cheery-setter-27`) for both frontends;
  pnpm-workspace build; `fulala.cz/menu` → `menu.fulala.cz` 301; accurate project
  naming; old repos archived; behavior-preserving, revertible cutover. Localhost reads
  the one project's **dev** deployment (`fleet-corgi-5`) loaded with a copy of real prod
  data, so localhost reflects production without ever writing to it.

## Out of scope (explicitly deferred — separate changes, in order)

- **Auto week-of-month schedule** — derive the menu-schedule banner fields
  (`weekNumber` = week-of-month, month, year, start/end) from the current Prague date
  deterministically (extends `dayKey.ts`), auto-by-default with admin override. Small,
  ships **after** this cutover is verified seamless. Its own change.
- **Menu rotation cycle entity** — a new Convex entity (id, name, description) that
  groups which dishes are active per cycle (tag menu items, switch active cycle to swap
  the live menu, admin UI). A schema migration + domain-modeling effort; kept out of a
  live-domain cutover on purpose so the cutover stays behavior-preserving and
  verifiable. Its own openspec change (use `convex-migration-helper`).
