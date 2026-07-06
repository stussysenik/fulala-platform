# Design — cutover-live-domains-to-monorepo

## Context

Two live domains serve two **old standalone repos**; the consolidated Turborepo is
unhosted (see `proposal.md` for the evidence table). Goal: make the live domains serve
the monorepo with a seamless, revertible cutover, preserving deploy history and old
artifacts. Constraints gathered by interview (2026-07-06) and from Vercel/GitHub facts.

## Decision 1 — Re-point existing projects, don't create new ones

**Chosen:** change each existing Vercel project's connected Git repo + Root Directory:
- `fulala-live-menu` → repo `fulala-platform`, Root Dir `apps/web-menu`
- `fulala-public`   → repo `fulala-platform`, Root Dir `apps/web-site`

**Rejected — fresh blue-green projects.** Vercel deploy history is per-project, so fresh
projects start empty and **fragment** the history the user explicitly wants to keep, and
force re-provisioning every env var (Convex URLs, Stripe test keys + webhook secret) and
re-adding domains — more surface for a broken "seamless" cutover.

**Why re-pointing is still safe/recoverable:** a re-point changes only the *source* of
future builds. Past deployments remain immutable and reachable at their
`dpl-*.vercel.app` URLs; Vercel **instant rollback** re-promotes an already-built
deployment (no rebuild), so rollback survives the source swap. The re-point itself is
reverted by pointing the project back at the old repo.

**Rejected — merge into one SvelteKit app.** Two SvelteKit apps cannot share one
`adapter-vercel` build; "one Vercel project" would require merging routes + backend
wiring into a single codebase — a large refactor that couples the priority signage
surface (`/tv-*`, webOS TVs) to the marketing site's release cadence. Not worth it.

## Decision 2 — `fulala.cz/menu` is a 301 redirect, not a transparent proxy

`menu.fulala.cz` serves SvelteKit at root `/`. A proxy that keeps the URL as
`fulala.cz/menu` needs SvelteKit `paths.base = '/menu'`, which then changes how
`menu.fulala.cz` itself serves (asset URLs, root routing) — regression risk on the
signage surface for a cosmetic URL win. **Chosen:** a 301 from `fulala.cz/menu` to
`menu.fulala.cz` (config-level redirect in `apps/web-site`). Both "work" from the
customer's click; the address bar lands on the subdomain. Zero risk to the menu app.

## Decision 3 — Build through the pnpm workspace, per-app Root Directory

`apps/web-menu/vercel.json` currently overrides `installCommand: "npm install"`, but the
repo is a **pnpm workspace** (`pnpm-workspace.yaml`, `packageManager: pnpm@9.15.0`).
Under a monorepo Root Directory, install must resolve the workspace from the repo root
via pnpm; an `npm install` inside the app dir does not see the workspace and is the most
likely cutover break. Fix the install/build wiring so Vercel uses pnpm + Turbo. Keep
`adapter-vercel` per app (menu: `nodejs20.x` + `fra1`; site: default) unchanged.

## Decision 4 — Archive old **repos** (not delete, not the Vercel projects)

The recoverability guarantee shifts from "keep an old Vercel project intact" to:
(a) GitHub-**archive** `stussysenik/fulala-live-menu` and `stussysenik/fulala.cz`
(read-only, restorable), and (b) Vercel's immutable per-deploy URLs + instant rollback.
Archiving the *repos* stops accidental drift back to the old sources while keeping the
full old code + history browsable.

## Cutover order (behavior-preserving; each step revertible)

1. Pre-flight (read-only + local): confirm `fulala-platform` `main` is the intended live
   code and at parity with what's live; `turbo run build` both apps to catch the
   pnpm-vs-npm install break before prod.
2. Fix build wiring (`web-menu/vercel.json` pnpm) + add the `fulala.cz/menu` 301 in
   `web-site`. Land on `main`.
3. Re-point both Vercel projects (Git repo + Root Dir). Redeploy from `main`.
4. Smoke-test on `*.vercel.app` (both apps, canonical Convex data, signage `/tv-*`,
   `/menu` redirect) **before** trusting the live domains.
5. GitHub-archive the two old repos.

## Risks

- **`main` not at parity / branch not merged.** Working branch is `feat/platform-ordering`;
  Vercel deploys `main`. Pre-flight (step 1) must confirm/merge before re-point.
- **Env parity.** Re-pointing keeps existing env vars; verify the monorepo apps expect
  exactly those (`PUBLIC_CONVEX_URL`, `PUBLIC_LIVE_MENU_URL`, Stripe test keys/webhook).
- **Vercel project-settings edit** (Git connection + Root Dir) is a dashboard/API action,
  not covered by the read/deploy MCP surface — done by the operator, revertible.
