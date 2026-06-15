# todo — establish-unified-platform

> Source of truth for execution. Localhost-only. No production deploys.
> HARD GATE: localhost must be validated by the owner before any phase beyond 0.

## Phase 0 — Monorepo foundation (IN PROGRESS)
- [x] Locate both source apps (web-site = fulala-public, web-menu = fulala-live-menu)
- [x] Verify F1 firsthand (.env.local → cheery-setter-27 production)
- [x] Enable pnpm via Corepack (9.15.0)
- [x] git init (local, commit often)
- [ ] Root scaffold: package.json (packageManager pnpm), pnpm-workspace.yaml, turbo.json, tsconfig base, .gitignore
- [ ] packages/config: strict tsconfig + shared uno.config.ts (Phase 8 prep)
- [ ] Move fulala-live-menu source → apps/web-menu
- [ ] Move fulala-public source → apps/web-site
- [ ] F1 fix: rewrite apps/web-menu/.env.local off production (local/isolated dev only)
- [ ] Drop per-app bun.lock* / package-lock.json → root pnpm-lock.yaml
- [ ] pnpm install at root
- [ ] Provision local (anonymous) Convex per app — no cloud, no prod
- [ ] Root dev command brings up both apps + local Convex; document in README
- [ ] Create private GitHub repo (stussysenik), push
- [ ] Boot both apps on localhost
- [ ] **STOP — owner validates localhost**

## Phases 1–9
See openspec/changes/establish-unified-platform/tasks.md — executed one phase at a
time, each gated on owner localhost validation.

## Review
_(filled in at end of each phase)_
