---
status: accepted
date: 2026-08-15
decision-makers: user
consulted: Claude
informed: staff
implemented: 2026-08-15
---

# Tailwind v4 and UnoCSS coexist in the consolidated app

## Context and Problem Statement

The consolidated `apps/fulala` app merges two codebases with different styling systems: `web-menu` used UnoCSS + `tokens.css` design tokens, while `web-site` used Tailwind CSS v4 with a `@theme` block. Both systems are present in the merged app. How do we handle the styling without rewriting one system in the other's terms?

## Decision Drivers

- Rewriting all Tailwind classes to UnoCSS/plain CSS is too large a migration
- Both systems compile to CSS at build time (no runtime cost)
- The marketing surface has strong Tailwind conventions (utility-first, responsive prefixes)
- The menu/admin surface has strong UnoCSS + design token conventions
- Adding Tailwind to the consolidated app is pragmatic; rewriting is not

## Considered Options

1. **Rewrite all Tailwind to UnoCSS/plain CSS** — largest migration, highest fidelity to "native first"
2. **Add Tailwind v4 to the consolidated app, scope by surface** — marketing uses Tailwind, menu/admin use UnoCSS + tokens
3. **Rewrite all UnoCSS to Tailwind** — would break the design token system and existing component conventions

## Decision Outcome

Chosen option 2: Add Tailwind v4 to `apps/fulala`. The `@tailwindcss/vite` plugin runs alongside UnoCSS. The `(marketing)` route group uses Tailwind utility classes; the menu and admin surfaces continue using UnoCSS + `tokens.css`. Marketing-specific component classes (`.btn-primary`, `.btn-secondary`, `.text-shadow`) live in `(marketing)/marketing.css`.

## Consequences

- Good: Both systems coexist without rewrite; each surface keeps its conventions
- Good: No runtime cost — both compile to static CSS at build time
- Neutral: Two `@theme` blocks exist (one in `app.css` for Tailwind, custom properties in `tokens.css` for UnoCSS)
- Bad: Developers must know which system applies to which surface
- Bad: Slightly larger CSS output (both utilities generated), still well under the 30 MB total budget

## Confidence

0.85 — both systems are stable, the scoping is clear, and the build output is verified at 4.0M.
