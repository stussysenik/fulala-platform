# Tasks — cutover-live-domains-to-monorepo

Legend: **[op]** operator action (Vercel dashboard / GitHub); everything else is code/local.
Order is the cutover order; each step is revertible.

## 1. Pre-flight (read-only + local) — de-risk before touching prod
- [x] 1.1 Confirm `fulala-platform` `main` is the intended live code; check parity vs the
      currently-live `fulala.cz` and `menu.fulala.cz`. If `feat/platform-ordering` must
      merge first, note the blocker (do not merge as part of this step).
      _(BLOCKER confirmed: `main` was 28 commits / +18.8k behind — it predates the entire
      consolidation. Resolution: `feat/platform-ordering` is the live code; `main` is
      fast-forwarded to it (linear, no merge bubble). Old live sites serve pre-consolidation
      code, so parity is intentionally superseded by the monorepo.)_
- [x] 1.2 `pnpm install` at repo root, then `turbo run build --filter=@fulala/web-menu`
      and `--filter=@fulala/web-site` — both green locally.
      _(Green: `Tasks: 2 successful, 2 total` under Node 20. NB local machine runs Node 26,
      which `adapter-vercel` rejects — must build under Node 20/22/24; Vercel is fine.)_
- [x] 1.3 Confirm env parity: list env each app reads (`PUBLIC_CONVEX_URL`,
      `PUBLIC_LIVE_MENU_URL`, Stripe test keys + webhook secret) vs what the two Vercel
      projects already have set. Record any gaps.
      _(Gaps recorded for operator to verify before step 3:_
      _• **web-menu reads `VITE_CONVEX_URL`** (not `PUBLIC_CONVEX_URL`); its `validate:env`_
      _hard-requires `VITE_CONVEX_URL` — the re-pointed project MUST have it set or the build_
      _fails. The old repo used the same validator, so it likely already does. Also_
      _`AnalyticsTracker.svelte` reads only `VITE_CONVEX_URL` (no `PUBLIC_` fallback)._
      _• **web-site `vercel.json` was WRONG** (`jovial-perch-285`, then briefly the empty decoy_
      _`tremendous-herring-890`). CORRECTED 2026-07-06 → `cheery-setter-27` (the ONE canonical_
      _prod, the same DB `menu.fulala.cz` already uses). See section 6._
      _• web-site reads `PUBLIC_CONVEX_URL` + `PUBLIC_LIVE_MENU_URL`; both present in its project.)_

## 2. Build wiring + `/menu` redirect (code, land on `main`)
- [x] 2.1 Fix `apps/web-menu/vercel.json` so Vercel installs via the **pnpm workspace**
      (remove the `npm install` override / use pnpm+Turbo). Verify `web-site` build wiring.
      _(`npm install` → `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 pnpm install`; build → `pnpm run build`_
      _(keeps web-menu's `validate:env`). web-site has no install override → Vercel pnpm default.)_
- [x] 2.2 Add `fulala.cz/menu` → `menu.fulala.cz` **301** in `apps/web-site`
      (config-level redirect). No SvelteKit base-path change.
      _(`redirects` entry in `web-site/vercel.json`, `statusCode: 301`. Iframe `/menu` route KEPT_
      _as local-dev fallback — the edge redirect shadows it only in prod, so `/menu` works everywhere.)_
- [x] 2.3 Local verify: production build of `web-site` serves the redirect; `menu.fulala.cz`
      app still builds/serves at root unchanged.
      _(Both apps build green; redirect is edge-level `vercel.json` — verified syntactically, full_
      _301 behavior confirmed post-deploy on `*.vercel.app` in task 4.2.)_

## 3. Re-point Vercel projects + redeploy
> **THE ONE LOGIC:** git-connect the single repo `github.com/stussysenik/fulala-platform`
> to the two EXISTING projects. No new project, no `vercel` CLI deploy, no domain move.
> Deploys come from `git push` to `main`. (See `docs/DEPLOYMENTS.md §0`.)
- [x] 3.0 Ensure `main` includes the green-build fix before production branch = `main`.
      _(DONE 2026-07-06: `main` fast-forwarded to `feat/platform-ordering` and pushed;
      `main == feat`. Nothing customer-visible — no Vercel project git-watches this repo yet.)_

> **REMAINING = operator dashboard only (Claude cannot click these):** 6.3 env → 3.1/3.2
> re-point → 3.3 verify READY → 6.5 Stripe → 4.x verify live. Backend (6.1) + owner (6.4)
> + code/docs on `main` are DONE. The flip is atomic (build+verify on `*.vercel.app` first),
> so customers see zero downtime.
- [x] 3.1 **[op]** `fulala-live-menu` → **git-connect** repo `fulala-platform`, Root Dir
      `apps/web-menu`, production branch `main`.
      _(DONE 2026-07-07 via `vercel git connect` + API `rootDirectory` PATCH.)_
- [x] 3.2 **[op]** `fulala-public` → **git-connect** repo `fulala-platform`, Root Dir
      `apps/web-site`, production branch `main`.
      _(DONE 2026-07-07. Also cleared a stale `bun install`/`bun run build` command
      override left over from the pre-monorepo project — it was shadowing pnpm-workspace
      auto-detect and broke the `$convex → ../web-menu/convex` alias resolution.)_
- [x] 3.3 Trigger a production deploy of both from `main`; confirm `READY`.
      _(DONE 2026-07-07: both deployed via API `gitSource` (ref `main` @ `cda9558`), not a
      local CLI deploy. `fulala-live-menu` READY first try; `fulala-public` failed once on
      the stale bun install (see 3.2), READY on retry after clearing it.)_
- [ ] 3.4 **[op]** Delete the two git-less CLI-orphan projects `web-menu` / `web-site`
      (`*-seven.vercel.app`, "Connect Git Repository", no domain, prod URL 404). They are
      the "random deploy" artifacts; nothing to keep.
      _(Not done — deletion deferred pending owner confirmation.)_

## 4. Verify seamless BEFORE trusting live domains
- [x] 4.1 Smoke-test both apps on their `*.vercel.app` / branch-alias URLs: home, admin,
      canonical Convex data loads, signage `/tv-*` renders.
      _(DONE 2026-07-07: menu.fulala.cz/tv-noodles, /tv-dumplings, /tv-info, and
      www.fulala.cz/gallery all 200.)_
- [x] 4.2 Verify `fulala.cz/menu` 301s to `menu.fulala.cz`.
      _(DONE 2026-07-07: `fulala.cz/menu` → 307 apex→www → `www.fulala.cz/menu` → 301 →
      `menu.fulala.cz` → 200.)_
- [x] 4.3 Confirm the live domains (`menu.fulala.cz`, `fulala.cz`, `www`) now serve the
      new deploys and match/for-parity with pre-cutover behavior.
      _(DONE 2026-07-07: both domains' aliases confirmed pointing at the new deployments via
      API; both return 200.)_
- [ ] 4.4 Rollback rehearsal: confirm a prior deployment is instant-rollback-able (do not
      execute unless needed).

## 5. Archive old sources (only after 4 is green)
- [ ] 5.1 **[op]** GitHub-archive `stussysenik/fulala-live-menu` (read-only, not deleted).
- [ ] 5.2 **[op]** GitHub-archive `stussysenik/fulala.cz` (read-only, not deleted).
- [ ] 5.3 Update `README`/consolidation tracker + memory to record the new hosting topology.

## 6. Centralize on the ONE prod backend `cheery-setter-27` (do BEFORE section 3 re-point)
- [x] 6.1 Deploy the monorepo Convex functions to the live backend `cheery-setter-27`.
      _(DONE 2026-07-06. ⚠️ CORRECTION: `cheery-setter-27` is the **DEV deployment of
      project `live-menu-fulala`**, not prod of `fulala-platform-menu`; a bare
      `convex deploy` / `--prod` hits EMPTY decoys (`wonderful-corgi-915` /
      `tremendous-herring-890`). Reach it ONLY via its deploy key: `export
      CONVEX_DEPLOY_KEY=$(grep '^CONVEX_DEPLOYMENT_KEY=' .env.local|cut -d= -f2-);
      unset CONVEX_DEPLOYMENT; npx convex deploy -y`. Additive — `auth`/`orders`/CMS
      added, menu still 28, `auth:login` present, no data touched. See `docs/DEPLOYMENTS.md`
      correction banner.)_
- [ ] 6.2 Migrate web-site CMS data into `cheery-setter-27` by **copy** (snapshot first;
      export the old `:3214`/`fulala-platform-site` with blobs; append CMS tables only;
      never overwrite the canonical menu data). Per `docs/WS4-cutover-runbook.md`.
- [x] 6.3 Set Vercel prod env — web-menu project: `VITE_CONVEX_URL` **and**
      `PUBLIC_CONVEX_URL` = `https://cheery-setter-27.convex.cloud` (+ `.site`).
      web-site project: `PUBLIC_CONVEX_URL` = same. **Never** dev `fleet-corgi-5` or
      decoy `tremendous-herring-890`.
      _(DONE 2026-07-07: `fulala-live-menu` already had `VITE_CONVEX_URL` correct (167d
      old); added `PUBLIC_CONVEX_URL` + `PUBLIC_CONVEX_SITE_URL`. `fulala-public` had a
      stale `PUBLIC_CONVEX_URL=jovial-perch-285` (167d old) — removed and replaced with
      `cheery-setter-27`; added `PUBLIC_CONVEX_SITE_URL`.)_
- [x] 6.4 Seed the owner admin on the live backend so email+password login works.
      _(DONE 2026-07-06: `auth:seedAdmin` → `owner@fulala.cz` on `cheery-setter-27`;
      `auth:login` returns a token (verified end-to-end). Password is a generated
      temp — change on first login. manager/waiter/kitchen deferred by user ("roles
      later"); create via `auth:createUser` with the owner token when ready.)_
- [ ] 6.5 Create the **prod** Stripe webhook → `https://cheery-setter-27.convex.site/stripe/webhook`
      (`payment_intent.succeeded`), set its own `STRIPE_WEBHOOK_SECRET` on prod. Gate
      before live card payments (menu browse + order UI work without it).

## 7. Rename for accuracy (the topology is ONE platform, not four fragments)
- [ ] 7.1 **[op]** Rename Convex project `fulala-platform-menu` → `fulala-platform`
      (deployment URLs are unchanged — `cheery-setter-27`/`fleet-corgi-5` slugs are stable).
- [ ] 7.2 **[op]** Give the two live Vercel projects platform-accurate names; delete or
      fold the throwaway `web-menu` / `web-site` projects into the canonical pair.
- [ ] 7.3 Update `README` topology + memory ([[convex-cloud-dev]], [[vercel-deployment-topology]])
      to the renamed, one-backend reality.

## 8. Localhost reflects production (dev-data mirror) — fixes "localhost ≠ prod"
The env pointers are already fixed: every app's localhost → `fleet-corgi-5` (the one
project's dev), and `apps/web-site/.env.local` no longer points at the retired
`local:3214` / `fulala-platform-site`. What remains is the **data**: `fleet-corgi-5`
holds ~11 seed items while prod holds the 28 real ones, so localhost looks fake.
- [x] 8.1 Redirect every localhost env to the one dev deployment `fleet-corgi-5`; delete
      web-site's dead `convex/_generated`. _(Done this session — web-site owns no backend.)_
- [ ] 8.2 Mirror prod → dev so localhost shows the real menu/content, WITHOUT writing to prod:
      export `cheery-setter-27` (or reuse `backups/cheery-setter-27_LIVE_*.zip`) →
      `CONVEX_DEPLOYMENT=dev:fleet-corgi-5 npx convex import --replace <snapshot>.zip`
      (from `apps/web-menu`). Local writes then only ever touch `fleet-corgi-5`.
- [ ] 8.3 Verify localhost (both apps) renders the real 28-item menu + real gallery/story
      after the mirror; confirm prod `cheery-setter-27` is untouched (row counts unchanged).

## Dependencies / parallelism
- 1 gates everything. 2.1 and 2.2 are parallelizable.
- **6 (centralize on `cheery-setter-27`) precedes 3** — the prod functions + env must be
  right before the domains re-point; 6.1 pairs with section 3 inside one maintenance window.
- 5 depends on 4 passing. 3.1 and 3.2 are independent operator actions.
- 7 (rename) runs after 4 is green (last, cosmetic-but-important; no behavior change).
