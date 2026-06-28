> **Deep companion:** the full, code-grounded architecture (canonical schema, state machines, realtime flows, migration mechanics, cross-layer relationships) lives in `docs/ARCHITECTURE.md`. This file is the OpenSpec-level summary.

## Context

Two live SvelteKit + Convex apps independently re-implement restaurant commerce on two disconnected Convex backends. This design unifies them into one Turborepo with a single headless backend and a pure-TS domain core, so that web (now) and native clients (Swift/Flutter/Capacitor, later) share one source of truth. All work is localhost-only; production is provisioned later under separate approval.

```mermaid
flowchart TD
    subgraph Clients
        S[apps/web-site<br/>SvelteKit thin client]
        M[apps/web-menu<br/>SvelteKit thin client]
        N[future: Swift / Flutter / Capacitor]
    end
    subgraph Shared Packages
        D["@fulala/domain<br/>XState order machine + pure pricing/VAT/validation"]
        U["@fulala/ui<br/>shared Svelte components"]
        C["@fulala/config<br/>tsconfig / lint / tailwind preset"]
    end
    subgraph Backend
        B["packages/backend (ONE Convex)<br/>menu · orders · tables · qrCodes · payments · auth"]
        E["Effect.ts IO edges<br/>payment provider · print agent"]
    end
    S --> D
    M --> D
    N -.same Convex API.-> B
    S -->|HTTP+WS| B
    M -->|HTTP+WS| B
    S --> U
    M --> U
    D --> B
    B --> E
    E --> PAY[(Payment gateway<br/>stub in local)]
    E --> PRN[(Print agent)]
```

## Goals / Non-Goals

**Goals**
- One Convex backend as canonical source of truth; one canonical order model.
- Headless domain core reusable by native clients with zero web dependencies.
- All three ordering modes (dine-in QR, order-ahead, staff) on one lifecycle.
- Centralized provisioning + dashboard for tables, QR codes, and live orders.
- Fully demonstrable on localhost, including pay-via-QR via a stub provider.

**Non-Goals (this change)**
- Touching production links or production Convex deployments.
- Choosing/integrating a real payment gateway (only the seam + stub).
- Migrating to Hetzner (backend is *designed* to lift-and-shift; not executed here).
- Native app implementation (only contract readiness).
- CSS-framework changes (Tailwind 4 stays; no UnoCSS/Tachyons swap).

## Key Decisions

### D1 — One unified Convex backend (strangler), not 2 or 3
Chosen over a 3rd "commerce" backend (cross-backend reads, more ops) and over share-domain-only (no centralized dashboard possible — fails the core requirement). The menu app's `add-ordering-mvp` is **not deployed**, so unifying onto a single canonical model now avoids building a third order system. Canonical order model = site app's richer lifecycle + menu app's richer line-item modifiers.

### D2 — XState for state, Effect.ts for IO edges
XState owns *transitions* (order + table-session + payment lifecycles) as pure machines in `@fulala/domain` — illegal transitions become unrepresentable and testable. Effect.ts wraps only the *external IO edges* (payment gateway, print agent) inside Convex actions, giving typed errors instead of opaque throws. They meet at the actor's service boundary; neither leaks into components.

### D3 — Money as branded integer minor units
`type Cents = Brand<number, "Cents">`. All money is integer haléř; passing a raw `number` where `Cents` is expected is a compile error. VAT is one config value (default 12%), never hardcoded. Per-item VAT override is supported by the model but defaults off.

### D4 — Headless contract is the product
Business logic lives only in `@fulala/domain` and Convex functions. Components are thin. The acceptance test for "headless" is: `@fulala/domain` builds with no `svelte`/DOM dependency, and the full order→pay→status loop is drivable purely through Convex functions.

### D5 — Local-first, production isolated
Development runs against a local/dedicated dev Convex deployment seeded from exported (not live-connected) data. Production provisioning is a separate, owner-approved phase. No task in this change writes to or deploys production.

### D6 — Keep the stack; preserve the apps
Same framework/code: existing app source is moved in and re-pointed at shared packages, not rewritten. Tailwind 4 retained. **pnpm workspaces** (via Corepack, pinned in root `packageManager`) is the workspace/package manager paired with Turborepo; Nix flake dev env retained (pnpm added to the flake). Note: the source apps currently ship `bun.lock`/`bun.lockb` — these are dropped in favor of a single root `pnpm-lock.yaml` during Phase 0.

## Risks / Trade-offs

- **Schema unification is the hard part.** Two order shapes → one. Mitigation: author the canonical schema first, write pure mapping functions with unit tests, migrate locally, verify parity before retiring legacy tables.
- **Effect.ts onboarding cost.** Bounded by scoping it to IO edges only (D2); the rest of the codebase stays plain TS + XState.
- **Convex single-deployment coupling.** A bad backend change could affect both apps. Mitigation: dev deployment is isolated from prod; changes proven in localhost first; strangler order limits blast radius.
- **"All three modes" scope.** Mitigated by the shared-spine approach: modes are entry points + views, not separate builds.

## Migration Plan (strangler, local only)

1. Stand up `packages/backend` with the canonical unified schema on a local/dev Convex deployment.
2. Author pure mapping functions (legacy menu + legacy site → canonical) with tests; seed dev deployment from exported snapshots.
3. Migrate `apps/web-menu` (data-richer, ordering-undeployed) onto the unified backend; verify menu + ordering in localhost.
4. Re-point `apps/web-site` (reservations, admin, QR/orders) onto the unified backend; verify in localhost.
5. Build QR provisioning, payments (stub), and the control center against the unified backend.
6. Retire duplicate legacy tables/models in the monorepo. (Production provisioning remains a later, separate, approved phase.)

## Critical findings from the existing code (must not be lost)

- **F1 — dev points at prod.** `fulala-live-menu/.env.local` sets `CONVEX_DEPLOYMENT=dev:cheery-setter-27` (= production). The unified backend MUST use a separate isolated dev deployment.
- **F2 — backups lack blobs.** Existing `backups/*.zip` were exported without `--include-file-storage` (no `_storage/` dir). Migration re-exports with the flag (owner-run) or reconstructs images from static `/images` assets.
- **F3 — VAT money bug.** Site 21% / menu 10%; correct CZ food rate is 12%. Legacy tax is recomputed, not converted.
- **F4 — weak auth hash.** `users.passwordHash` is SHA-256; move to Argon2id/scrypt before any production phase.
- **F5 — scan over-counts.** `recordScan` increments on every mount; replaced by idempotent `openSessionFromScan`.
- **F6 — full-table scans.** `getStats`/`listActive` scan the whole orders table per change; replaced by a `dailyStats` rollup + `by_active` index.

## D7 — UnoCSS migration is asymmetric (owner-locked CSS engine swap)
Tailwind 4 → UnoCSS with attributify + tachyons/wind presets. `apps/web-menu` is ~1 day (it's CSS-variable driven; Tailwind is barely used). `apps/web-site` is the real cost: Phase 0 = `presetWind3` compatibility mode (existing classes keep working, pixel-identical, tokens lifted into `uno.config.ts`), gated on Storybook+Playwright screenshot parity. Attributify is opt-in on touched components; a full AST-aware codemod is deferred/optional (authoring-only, no user-visible change). Runtime theming (`themeToCssVars`) is CSS-custom-property based and ports unchanged.

## Execution update — 2026-06-28 (owner-approved, supersedes where noted)

The owner approved shipping to production for a Sunday test. These deltas refine
(not discard) the decisions above; the strangler end-state (D1) is unchanged — we
reach it by *growing the surviving app's deployment* rather than standing up an empty
`packages/backend` first.

### D8 — `apps/web-menu` is the surviving platform app (revises D1 sequencing)
`web-menu` already owns the #1 priority surface (rich menu, `/tv` displays, theme
engine, display control center) **and** a session-cart `/order` flow. Its Convex
deployment (`senik:fulala-platform-menu`) becomes the single canonical backend; the
commerce primitives (tables, floorPlans, qrCodes, table-bound orders, reservations,
roles, payments) are **added to it**, ported from the proven `apps/web-site`
implementation. This satisfies D1 ("one unified Convex backend") sooner and with less
new code than a from-scratch `packages/backend`. `apps/web-site` (fulala.cz marketing,
public reservations) is migrated in gradually afterward. Extraction of the backend +
domain into `packages/*` remains the eventual refactor, not a blocker for shipping.

### D9 — UI stack: Svelte 5 + UnoCSS + CVA; Lit deferred (revises D6/D7, Non-Goals)
Tailwind 4 → **UnoCSS** is now in-scope and done first (the owner's explicit
priority for an overflow-safe storefront). Engine: `presetWind3` for class compat +
`presetAttributify`, with **overflow-guard preflights** (the real "nothing escapes the
rendering engine" guarantee: `max-width:100%` media, `min-width:0` flex children,
`overflow-x` containment). **CVA** (`class-variance-authority`) manages typed component
variants (button / badge / order-status / KDS-card). **Lit is deferred** — Svelte 5
already compiles to small fast JS (serves the "fastest client" goal); Lit would add a
second runtime for no current consumer (native clients use the Convex API directly).
Lit is reserved for a future *embed-anywhere widget* (`packages/ui-embed`) only.

### D10 — Production track approved (revises D5, Non-Goals)
Production is now in scope via **isolated, new** cloud resources: Convex Cloud (prod
deployment of the `fulala-platform-menu` project) + a **new** Vercel project
`fulala-platform`. The live sites (`fulala-public`/www.fulala.cz,
`fulala-live-menu`/menu.fulala.cz) and their old Convex deployments are **never**
written to, redeployed, or cut over in this change. Real menu data was imported
**read-only** from prod `cheery-setter-27` (export → local import) — data seeding, not a
live connection (consistent with F2, now satisfied).

## Open Questions

- Real payment provider (Stripe vs Comgate vs GoPay) — deferred; only the seam + stub are in scope now.
- Reservations: keep as-is under unified-backend or spec separately later.
- Hetzner self-host cutover specifics (Convex self-hosting vs managed) — design for portability now, decide later.
