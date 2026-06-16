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

## Services (what the monorepo ships)

These are the runtime services this repo owns and runs locally.

### `apps/web-site` — fulala.cz (public site + admin)
SvelteKit 2 + Svelte 5 · Tailwind 4 · Convex (`convex-svelte`) · `qrcode` · `bits-ui`.

- **Public routes:** home, `menu`, `order`, `reservations`, `gallery`, `story`, `contact`.
- **Admin console (`/admin`):** `login`, `menu`, `categories`, `orders`,
  `reservations`, `tables` (+ `floor-plan`), `qr-codes`, `media`, `gallery`.
- **Convex backend (`convex/`):** `auth`, `menu`, `categories`, `orders`,
  `reservations`, `tables`, `floorPlans`, `qrCodes`, `gallery`, `media`,
  `story`, `settings`, `seed`.
- Dev: `pnpm dev:site` → http://localhost:5181 · tests: `vitest` + Playwright.

### `apps/web-menu` — menu.fulala.cz (live menu + TV displays)
SvelteKit + Svelte 5 · Tailwind 4 · Convex · Storybook · Playwright · `sharp`.

- **Routes:** live `menu`, TV displays `(tv-portrait)` / `(tv-valentine)`,
  `admin`, `order`, and an `api` route group.
- **Convex backend (`convex/`):** `menu`, `orders`, `layouts`,
  `displaySections`, `events`, `analytics`, `exchangeRates`, `sync`, `crons`,
  `archive`, `settings`, `seed`.
- Dev: `pnpm dev:menu` → http://localhost:5180 · Storybook: `pnpm --filter
  @fulala/web-menu storybook` (port 6006) · tests: Vitest + Playwright.

### Convex (backend service)
Each app runs its **own local, isolated** Convex deployment on
`127.0.0.1:3210` — schema, queries, mutations, actions, and crons live in each
app's `convex/`. No cloud account, no production link (see finding F1).

### `packages/config` — shared build config
`@fulala/config`: strict `tsconfig.base.json` + UnoCSS config consumed by both
apps (Phase 8 consolidation).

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

## Tooling & suites we have access to

External services and AI tooling wired into this workspace (via Claude Code MCP
servers, skill suites, and subagents). These assist development — they are **not**
part of the shipped product.

### MCP servers
- **Figma** — design ↔ code in both directions (read designs to code, push
  code/UI into Figma, Code Connect, FigJam diagrams).
- **Chrome DevTools** — browser automation, debugging, network/console
  inspection, performance traces, Lighthouse audits.
- **Vercel** — deploy, env vars, project status, marketplace integrations
  (auth gated; no prod deploys per guardrails).
- **Google Workspace** — Gmail, Google Calendar, Google Drive (auth gated).
- **Sequential Thinking** — structured multi-step reasoning.
- **IDE** — language diagnostics + code execution (`mcp__ide`).

### Skill suites
- **superpowers** — brainstorming, TDD, systematic debugging, plan
  writing/execution, code review, parallel-agent dispatch, worktrees.
- **OpenSpec (`opsx:*`)** — spec-driven change proposals, apply/verify/archive
  workflow (this repo is OpenSpec-managed — see `openspec/`).
- **Vercel** — AI SDK, Next.js, deployments/CI-CD, storage, firewall, shadcn,
  env vars, and more platform guidance.
- **Figma** — generate design/library, Code Connect, diagrams, SwiftUI bridge.
- **frontend-design** — distinctive, production-grade UI generation.
- **Standalone** — `code-review`, `deep-research`, `verify`, `run`,
  `security-review`, `loop`, `schedule`, plus author-specific skills
  (Addy Osmani, Matt Pocock TypeScript, Emil design-eng, Aiden React).

### Subagents
- **Explore** (read-only search), **Plan** (architecture/implementation plans),
  **general-purpose**, **claude-code-guide**, and Vercel specialists
  (`ai-architect`, `deployment-expert`, `performance-optimizer`).

> Availability depends on auth/session; MCP servers requiring interactive login
> may be absent in headless/CI runs.

## Guardrails

- **No production deploys** from this repo while the platform is being unified.
- `.env*` and `backups/` are gitignored — never commit secrets or prod data dumps.
- Localhost must be **owner-validated** before advancing past each phase.
