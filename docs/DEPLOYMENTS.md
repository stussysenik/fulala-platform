# Deployed reality — the one database and its views

> The blunt, present-tense map of what is **actually live**. `ARCHITECTURE.md` is the
> aspirational design (`packages/backend`, `control-center`, `@fulala/domain`) — a target,
> not the deployment. When they disagree, **this file wins** for "what is running now."
> If you ever think you're looking at a second backend, you're looking at drift — delete it.

## 🔑 Ground-truth correction (2026-07-06) — read before anything below

A `convex deploy --dry-run` proved the Convex ownership/type in this doc was wrong.
**Corrected reality:** `cheery-setter-27` is the **DEV deployment of project
`live-menu-fulala`** (`senik:live-menu-fulala:dev/senik`), *not* the production of
`fulala-platform-menu`. It nonetheless holds the real 28-item menu and serves
`menu.fulala.cz`. **Neither** project's `production` slot has the real data —
`tremendous-herring-890` (prod of `fulala-platform-menu`) and `wonderful-corgi-915`
(prod of `live-menu-fulala`) are both **empty**. Consequently `npx convex deploy` and
`--prod` aim at empty deployments; the live backend is reachable **only via its deploy
key** `dev:cheery-setter-27|…` (root `.env.local` `CONVEX_DEPLOYMENT_KEY`; CLI env var
`CONVEX_DEPLOY_KEY`). The consolidated `auth`/`orders`/CMS functions were deployed there
(additive) on 2026-07-06. Where this doc below says "`cheery-setter-27` = prod of
`fulala-platform-menu`," substitute the above. Open follow-up: re-home the data onto a
real production deployment.

## 0. The one logic (no alternatives)

**One repo → git-connected to Vercel → one backend. Each live domain is served by re-pointing
its *existing* project at the monorepo. Nothing new is ever created.** Two Vercel projects is
not a second logic — it is this one rule applied to two apps. Dead options, never re-open:
"new project", "CLI deploy", "move the domain", "merge into one app". Just: connect the repo,
per-app Root Directory, branch `main`, backend `cheery-setter-27`.

## 1. There is ONE database

`cheery-setter-27` (Convex, project `fulala-platform`, formerly `fulala-platform-menu`) is
the **single source of truth**. It holds *everything the business has*:

- menu (dishes, prices, sections, schedule)
- orders · order ledger · payments
- reservations
- gallery · media · story  ← the marketing content too
- admin users + sessions (owner / manager / waiter / kitchen)

There is no "menu database" and "site database". One DB. The functions that serve all of
this live in `apps/fulala/convex/` and deploy to `cheery-setter-27`. The app was consolidated
from `apps/web-menu` (menu + admin) and `apps/web-site` (marketing) into the single
`apps/fulala` — `apps/web-site` is deleted, its marketing pages ported to fulala's
`(marketing)` route group.

| Alias | Convex deployment | Use |
|-------|-------------------|-----|
| **`@prod`** | **`cheery-setter-27`** | THE production DB. Real data. Both frontends in prod. `https://cheery-setter-27.convex.cloud` (+ `.site`) |
| `@dev` | `fleet-corgi-5` | cloud dev mirror; phone-reachable for QR scans. Both frontends locally. |
| ✗ decoy | `tremendous-herring-890` | empty seed. **NEVER** point anything here. |
| ✗ dead drift | `fulala-platform-site` / `local:3214` | web-site's old private backend. **Deleted / never used.** web-site owns no DB. |

**Proof (verified 2026-07-06, `convex run menu:getMenuItems`):** `cheery-setter-27` = **28**
menu items (the real curated menu) · `fleet-corgi-5` = 11 (seed) · `tremendous-herring-890`
= 11 (identical seed → decoy). The repo only ever deploys to `cheery-setter-27` (prod) and
`fleet-corgi-5` (dev) — grep the tree for deployment slugs and nothing else is referenced by
live config.

## 1b. The Convex project sprawl — everything to delete

The Convex dashboard shows **seven** `fulala*` projects. They exist because of a repeated
reflex: **"let me just create a new project."** That reflex is the whole disease — on Convex
*and* on Vercel. There is exactly **one** keeper; everything else is **archived, not deleted —
keep the history.** Only delete a project you've opened and confirmed is **empty AND a
duplicate**.

| Convex project | Verdict |
|----------------|---------|
| **`fulala-platform-menu`** (holds `cheery-setter-27` + `fleet-corgi-5`) | ✅ **KEEP — the platform.** Name stays as-is unless the empty orphan below is deleted to free `fulala-platform`; the canonical name lives in this doc regardless. |
| `fulala-platform-site` | 🗄️ archive — drift; web-site owns no backend. Delete only if opened and confirmed empty. |
| `fulala-platform` (orphan, 16d) | ❓ open it — if **empty**, delete (frees the good name); if it has data, archive. |
| `fulala-verify` | 🗄️ archive |
| `fulala-live-menu` (Convex project) | 🗄️ archive — superseded by `cheery-setter-27` |
| `live-menu-fulala` | 🗄️ archive — legacy |
| `fulala` | 🗄️ archive — legacy |

Rule of thumb: **archive by default** (Convex keeps it recoverable, history intact). Delete is
reserved for a project that is provably empty *and* redundant with another — never for anything
holding rows you might want later.

> **THE ONE RULE.** There is one Convex project (`fulala-platform`) with one prod
> (`cheery-setter-27`) and one dev (`fleet-corgi-5`), and two Vercel projects on top. Never
> create a new project to "start clean" — point at these. New surfaces are new *slugs and
> functions inside* `cheery-setter-27`, never a new database.

## 2. Every live URL is a view onto that one DB

Same data, different slice. `menu.fulala.cz` and `fulala.cz/menu` are **the same menu** —
two addresses, one source.

| URL | Shows | Notes |
|-----|-------|-------|
| `menu.fulala.cz` | menu + ordering | **canonical** menu URL — QR codes and webOS TV signage point here. Rewrites `/` → `/menu` internally. |
| `fulala.cz` `/`, `www` | marketing: home · our-story · contact · gallery | reads the **same** `cheery-setter-27`. Marketing surface lives at `/`. |
| `fulala.cz/menu` | the menu | `301` → `menu.fulala.cz` (no proxy). Both domains serve the **same** `apps/fulala` build. |

## 3. Hosting = git-driven, ONE repo, two build targets

The source of truth is ONE GitHub repo: **`github.com/stussysenik/fulala-platform`**. Vercel
connects to THAT repo; deploys come from **`git push` to `main`**, never from ad-hoc `vercel`
CLI pushes. Two SvelteKit apps → two build outputs, so two Vercel projects on the *same* repo
(different Root Directory). The "2" is just "2 apps," not two sources — one repo, one backend.

**Both Vercel projects now point to the consolidated `apps/fulala`.** The app serves
marketing at `/` and the menu at `/menu`; each domain rewrites to its surface:

| Vercel project (KEEP) | Serves | Connect to repo | Root Directory | Prod branch | Routing |
|-----------------------|--------|-----------------|----------------|-------------|---------|
| `fulala-live-menu` | `menu.fulala.cz` | `stussysenik/fulala-platform` | `apps/fulala` | `main` | `/` → `/menu` (rewrite) |
| `fulala-public` | `fulala.cz` / `www` | `stussysenik/fulala-platform` | `apps/fulala` | `main` | `/` → marketing home; `/menu` → 301 → `menu.fulala.cz` |

Both projects build the *same* app — one repo, one backend, one app, two domain views.
The `apps/web-site` directory is deleted; its marketing pages were ported to fulala's
`(marketing)` route group, its admin routes were duplicates of fulala's canonical admin.

❌ **`web-menu` / `web-site` (`*-seven.vercel.app`) are CLI-deploy orphans** — the "Connect
Git Repository" state, no git, no domain. They are the *random-deploy artifacts*. Remove them
(they hold no history worth keeping). Do NOT wire a repo into them — the real projects above
already own the domains.

> Same reflex as the Convex sprawl: the fix is git-connect the ONE repo to the projects that
> already exist, never spin up a fresh CLI project.

## 4. Env truth (so prod never points at the wrong DB again)

Both Vercel projects, **production**:

```
PUBLIC_CONVEX_URL      = https://cheery-setter-27.convex.cloud
VITE_CONVEX_URL        = https://cheery-setter-27.convex.cloud   # web-menu also hard-requires this
PUBLIC_CONVEX_SITE_URL = https://cheery-setter-27.convex.site
```

Local dev = the `fleet-corgi-5` URLs. **Never** set a prod var to `fleet-corgi-5`,
`tremendous-herring-890`, or any `local:*`.
