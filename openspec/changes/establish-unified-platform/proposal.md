## Why

Fulala runs two live SvelteKit + Convex apps — `fulala.cz` (marketing, reservations, admin, and a **deployed** orders/tables/QR system on Convex `jovial-perch-285`) and `menu.fulala.cz` (rich menu/themes/displays plus a session cart on Convex `cheery-setter-27`). Both are independently re-implementing the same restaurant-commerce primitives (orders, tables, QR codes) on **two backends that cannot see each other's data**. This makes the stated goal — *one centralized dashboard of tables and active QR codes, with provisionable pay-via-QR ordering* — impossible by construction, and creates real divergence bugs (e.g. VAT charged at 21% on one side, 12% on the other).

We are centralizing now, before building more, so that every ordering surface (dine-in QR, order-ahead, staff entry) and every future client (web today; Swift / Flutter / Capacitor later) reads from **one headless source of truth**.

## What Changes

- **NEW** Turborepo monorepo at this root containing both existing apps (preserved, not rewritten) plus shared headless packages.
- **NEW** Single unified Convex backend (`packages/backend`) as the canonical source of truth for menu, orders, tables, QR codes, payments, and auth — consumed identically by web and future native clients over Convex's HTTP+WebSocket API.
- **NEW** Headless domain layer: a pure-TypeScript `@fulala/domain` package (order/table-session lifecycle as an **XState** machine; pricing/VAT/option validation as pure functions) with **zero UI dependencies**, so native clients reuse it unchanged.
- **NEW** Pay-via-QR / online payment flow behind a provider-agnostic interface; external IO (payment gateway, print agent) modelled with **Effect.ts** typed-error edges inside Convex actions.
- **NEW** Central QR provisioning: generate, bind-to-table, rotate, and deactivate table QR codes from one place, with live scan visibility.
- **NEW** Centralized staff control center: one dashboard of all tables, all active QR codes, and one live order board (KDS) fed by every order source.
- **MODIFIED (canonicalization)** VAT becomes a single configurable source of truth defaulting to **12%** (CZ reduced rate for restaurant food); the live 21% value is corrected during migration.
- **BREAKING (internal only, post-cutover)** The two divergent order schemas are replaced by one canonical order model. Live deployments are untouched until an explicit, separately-approved production-provisioning phase.

## Capabilities

### New Capabilities
- `platform-foundation`: Turborepo layout, shared headless packages, local-first dev parity, and the strangler-migration approach that keeps live sites running.
- `unified-backend`: One Convex backend as canonical source of truth; canonical data model; single-source VAT/pricing config; headless API contract usable by any client.
- `order-orchestration`: One order lifecycle (XState state machine) spanning dine-in QR, order-ahead, and staff-entry modes over a single order model.
- `qr-provisioning`: Centralized generation, table-binding, rotation, deactivation, and scan tracking of table QR codes, with a defined session-security model.
- `online-payments`: Provider-agnostic pay-via-QR / online payment with a typed payment state machine and idempotent capture.
- `staff-control-center`: One real-time dashboard of tables, active QR codes, and a unified live order board (KDS) plus manual staff order entry.

### Modified Capabilities
<!-- The existing `customer-ordering`, `menu-display`, `currency`, and `event-management` specs live in the source repos and will be migrated/superseded under the capabilities above during this change; no in-place delta is authored here because this monorepo starts with an empty spec base. -->

## Impact

- **Code**: New monorepo root (`apps/web-site`, `apps/web-menu`, `packages/backend`, `packages/domain`, `packages/ui`, `packages/config`). Existing app source is moved in and re-pointed at shared packages — preserved, not rewritten.
- **Data**: New unified Convex schema; one-way local migration of menu + commerce data into a **local/dev** deployment. No live deployment (`jovial-perch-285`, `cheery-setter-27`) is read from or written to during this change.
- **Dependencies**: Adds `xstate`, `effect`, `turbo`; keeps `svelte@5`, `@sveltejs/kit@2`, `tailwindcss@4`, `convex`, `bits-ui`. **pnpm workspaces** is the package manager/workspace tool (enabled via Corepack; pinned in root `packageManager`). No CSS framework swap.
- **Deployment / environments**: All work is **localhost-only** against a local/dev Convex deployment. Production links and production Convex deployments are explicitly out of scope until a later, separately-approved provisioning phase. Target hosting stays Vercel (fra1) now, with the backend designed to lift-and-shift to the existing Hetzner box later.
- **Risk**: Strangler sequence (stand up unified backend → migrate data-richer menu app first → re-point site app → retire duplicates) bounds blast radius; nothing ships to users until proven in localhost.
