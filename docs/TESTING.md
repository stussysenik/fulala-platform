# Testing — Tests Are Mirrors

> **Tests are the proof.** They mirror what the application actually does. A passing
> test means the agreed-upon functionality is there. A failing test means deviation
> from the core product — and that deviation must be intentional, not accidental.

## The Onion Model

The product is an onion. Each layer depends on the ones inside it. Tests verify every
layer, so a change that breaks a deep layer is caught before it reaches a surface.

| Layer | What it verifies | Specs |
|-------|-----------------|-------|
| **1. Menu Display** | Page loads, items render from Convex, prices show, unavailable items marked | `web-menu/cypress/e2e/menu-display.cy.ts` |
| **2. Currency** | Multi-currency lens, switching updates prices, choice persists | `web-menu/cypress/e2e/currency.cy.ts` |
| **3. Admin** | Login gates access, dashboard renders, menu management works, live preview | `web-menu/cypress/e2e/admin.cy.ts` |
| **4. TV Signage** | TV portrait pages render without overflow, font sizes legible at 3m | `web-menu/cypress/e2e/tv-signage.cy.ts` |
| **5. Accessibility** | Lang attribute, contrast, keyboard nav, alt text, semantic structure | `web-menu/cypress/e2e/accessibility.cy.ts` |
| **6. Home Page** | Hero, features, CTAs render on the marketing site | `web-site/cypress/e2e/home.cy.ts` |
| **7. Navigation** | All pages reachable, active states, mobile menu, page titles | `web-site/cypress/e2e/navigation.cy.ts` |
| **8. Menu Page** | Menu page on marketing site — bridge to ordering | `web-site/cypress/e2e/menu.cy.ts` |
| **9. Responsive** | No horizontal overflow on any viewport, touch targets ≥44px | `web-site/cypress/e2e/responsive.cy.ts` |

## How the Gate Works

```
git push → GitHub Actions CI
                ├── quality (lint, typecheck, unit, build)
                ├── e2e-menu (Cypress against web-menu preview)
                └── e2e-site (Cypress against web-site preview)
                     │
                     ▼
              All pass? → merge to main → Vercel deploys
              Any fail?  → merge blocked → no deploy
```

**Tests are always committed.** They live in the repo, versioned with the code they
verify. A deploy that hasn't passed its tests is a deploy that hasn't proven itself.

## Running Tests Locally

```bash
# Unit tests (fast, no browser)
pnpm --filter @fulala/web-menu test:unit

# E2E — web-menu (requires dev server or preview)
cd apps/web-menu
pnpm build && pnpm exec vite preview --port 5173 &
pnpm test:e2e

# E2E — web-site (requires dev server or preview)
cd apps/web-site
pnpm build && pnpm exec vite preview --port 5175 &
pnpm test:e2e

# Interactive mode (Cypress UI)
pnpm test:e2e:open
```

## Archive

The previous Playwright test suite is archived at:
- `apps/web-menu/tests/archive/playwright/`
- `apps/web-site/tests/archive/playwright/`

These are kept for reference but are no longer run. The Cypress suite is the curated,
maintained test surface.

## Adding a New Test

1. Identify which onion layer it belongs to.
2. Add it to the corresponding spec file (or create a new one in `cypress/e2e/`).
3. Use `data-testid` / `data-cy` selectors — never CSS classes or DOM structure.
4. No arbitrary waits (`cy.wait(5000)`). Use assertions that retry.
5. Each test must be independent — no shared state between tests.
6. Run locally before pushing.

## CI Configuration

See `.github/workflows/ci.yml`. The E2E jobs run in parallel after the quality gate
passes. Both must pass before a PR can be merged to `main`.
