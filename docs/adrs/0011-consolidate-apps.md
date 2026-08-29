---
status: accepted
date: 2026-08-01
decision-makers: user
consulted: Claude
informed: staff
implemented: 2026-08-15
---

# Consolidate two apps into one

## Context and Problem Statement

Fulala runs two SvelteKit apps (`apps/web-menu`, `apps/web-site`) that share one Convex backend but deploy separately. Each has its own admin surface, layout, and navigation. This causes duplicate admin pages, divergent header/footer chrome, and every admin change made twice. The two-app split was a historical artifact of separate deployments that no longer need to be separate.

## Decision Drivers

- One admin, one layout, one navigation — no duplication
- One deploy path — feature → dev → verified → production
- One git history — append-only, clean, factual
- Preserve old deployment repos as historical records (never delete)
- 30 MB output budget forces discipline

## Considered Options

1. **Keep two apps, share more code** — doesn't solve the duplication, just moves it
2. **Merge into one app, new Vercel project** — one route tree, one deploy path, old repos archived
3. **Merge into one app, re-point old Vercel projects** — mixes deploy histories, contaminates the record

## Decision Outcome

Chosen option 2: Merge into `apps/fulala`, create new Vercel project, archive old repos on GitHub (read-only, never delete). Old Vercel projects preserved until cutover is verified.

## Consequences

- Good: One admin, one layout, no duplication
- Good: One deploy path, branch-protected production
- Good: Old repos preserved as historical records, never contaminated
- Bad: Route merge is mechanical work (moving files, updating imports)
- Neutral: Shared packages (`@fulala/admin`, `@fulala/convex`, `@fulala/domain`) remain until merge is verified, then potentially flattened

## Confidence

0.9 — the monorepo already builds both apps; merging routes is mechanical.
