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
      _• **web-site `vercel.json` hardcodes `PUBLIC_CONVEX_URL=jovial-perch-285.convex.cloud`** —_
      _confirm this is the canonical backend's **prod** deployment (not a stale pointer to_
      _web-site's de-owned backend) before re-point, else `fulala.cz` loads wrong data._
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
- [ ] 3.1 **[op]** `fulala-live-menu` → connect repo `fulala-platform`, Root Dir
      `apps/web-menu`, production branch `main`.
- [ ] 3.2 **[op]** `fulala-public` → connect repo `fulala-platform`, Root Dir
      `apps/web-site`, production branch `main`.
- [ ] 3.3 Trigger a production deploy of both from `main`; confirm `READY`.

## 4. Verify seamless BEFORE trusting live domains
- [ ] 4.1 Smoke-test both apps on their `*.vercel.app` / branch-alias URLs: home, admin,
      canonical Convex data loads, signage `/tv-*` renders.
- [ ] 4.2 Verify `fulala.cz/menu` 301s to `menu.fulala.cz`.
- [ ] 4.3 Confirm the live domains (`menu.fulala.cz`, `fulala.cz`, `www`) now serve the
      new deploys and match/for-parity with pre-cutover behavior.
- [ ] 4.4 Rollback rehearsal: confirm a prior deployment is instant-rollback-able (do not
      execute unless needed).

## 5. Archive old sources (only after 4 is green)
- [ ] 5.1 **[op]** GitHub-archive `stussysenik/fulala-live-menu` (read-only, not deleted).
- [ ] 5.2 **[op]** GitHub-archive `stussysenik/fulala.cz` (read-only, not deleted).
- [ ] 5.3 Update `README`/consolidation tracker + memory to record the new hosting topology.

## Dependencies / parallelism
- 1 gates everything. 2.1 and 2.2 are parallelizable. 3 depends on 2 landing on `main`.
- 5 depends on 4 passing. 3.1 and 3.2 are independent operator actions.
