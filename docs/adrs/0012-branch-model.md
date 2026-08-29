---
status: proposed
date: 2026-08-01
decision-makers: user
consulted: Claude
informed: all
---

# Branch model and deployment philosophy

## Context and Problem Statement

The live domains (`fulala.cz`, `menu.fulala.cz`) currently deploy from `main` via git-connected Vercel projects. Every messy dev commit auto-deploys to customer fronts. This is contamination — the customer-facing site should reflect deliberate releases, not dev chaos.

## Decision Drivers

- Production must be append-only, clean, protected
- Dev must be free — messy, fast, experimental
- Rollback must be instant (re-point domain to old deploy)
- History must be preserved (never delete repos or projects)
- Solo development needs automated gates (CI), not manual remembering

## Considered Options

1. **Keep auto-deploy from `main`** — simple but contaminates production with dev chaos
2. **Branch model: `dev` → `verified` → `production`** — four environments, each a superset
3. **Manual deploys only (no git connect)** — maximum control, minimum automation

## Decision Outcome

Chosen option 2: Three-tier branch model. `feature/*` → `dev` (auto-deploy, messy) → `verified` (auto-deploy, tested) → `production` (manual promote, protected). `production` branch requires PR + review, no direct pushes. CI enforces: type check, tests, 30 MB budget. Old Vercel projects (`fulala-live-menu`, `fulala-public`) preserved as instant rollback targets until cutover is verified.

## Consequences

- Good: Dev is free, production is protected
- Good: Instant rollback (re-point domain to old Vercel project)
- Good: CI enforces quality, no human remembering required
- Neutral: Three branches to manage instead of one
- Bad: Slightly more complex local setup (need to know which branch deploys where)

## Confidence

0.85 — standard industry practice, but the Vercel cutover mechanics need verification.
