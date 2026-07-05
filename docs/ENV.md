# Environment — one source of truth

Root **`.env.local`** is the single developer source of truth. Every variable
belongs to exactly one of three tiers below. The rule that keeps secrets safe:

> **Only `PUBLIC_*` / `VITE_*` may ever reach the browser or a build.** Everything
> else lives on the Convex deployment or in ops tooling and must never appear in a
> client bundle, a `PUBLIC_*` var, or a committed file.

`.env.local` and `backups/` are gitignored. This file is the map; the values live
in `.env.local` (local) and in Vercel / Convex (deployed).

## Tier 1 — Frontend-public (`PUBLIC_*` / `VITE_*`)
Safe in the browser. Set in each app's `.env.local` (local) **and** the app's Vercel
project env (deployed). Read via `$env/dynamic/public` (web-menu) or
`$env/static/public` (web-site).

| Var | Value | Consumed by |
|-----|-------|-------------|
| `PUBLIC_CONVEX_URL` / `VITE_CONVEX_URL` | canonical Convex deployment URL | both apps' Convex client |
| `PUBLIC_CONVEX_SITE_URL` | canonical Convex `.site` URL | webhooks / HTTP actions |
| `PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe **publishable** key (`pk_…`) | web-menu checkout |
| `PUBLIC_QR_BASE_URL` | `https://menu.fulala.cz` (prod) | origin baked into printed QR codes |
| `PUBLIC_LIVE_MENU_URL` | deployed web-menu origin | web-site `/menu` iframe |
| `PUBLIC_POSTHOG_KEY` | PostHog **project token** (`phc_…`, write-only ingest) | analytics init, both apps |
| `PUBLIC_POSTHOG_HOST` | `https://us.i.posthog.com` (US Cloud) | analytics init, both apps |

## Tier 2 — Convex-deployment env (`npx convex env set …`)
Server-only secrets that the Convex functions use. **Never** frontend, never a
`PUBLIC_*` var. Set once per deployment (`fleet-corgi-5` dev, and the prod
deployment at deploy time).

| Var | Why it's here, not in the frontend |
|-----|-----|
| `STRIPE_SECRET_KEY` (`sk_…`) | full API access — must never reach a browser |
| `STRIPE_WEBHOOK_SECRET` (`whsec_…`) | verifies inbound Stripe webhooks server-side |

## Tier 3 — Ops-only (never a build, never the browser)
Used by tooling / CI, not by either app at runtime.

| Var | Used by |
|-----|---------|
| `HETZNER_API_TOKEN` | **Unused — safe to remove.** DNS is Vercel-managed (domains live on the `fulala-public`/`fulala-live-menu` projects), so no Hetzner is needed. It's a Hetzner *Cloud* token; keep only if a compute host is ever provisioned (not planned). |
| `POSTHOG_PROJECT_ID` | PostHog admin/API reference (`493560`) — not an app secret. |
| `STRIPE_RESTRICTED_KEY` (`rk_…`) | scoped ops/reporting key; not used by app runtime. |

> **DNS ownership:** already yours — `fulala.cz`/`www` → Vercel project `fulala-public`,
> `menu.fulala.cz`/`live-menu.fulala.cz` → `fulala-live-menu`. At cutover we just
> reassign those domains to the new `fulala-platform` project(s) in Vercel. No
> external DNS provider, no nameserver changes.

## Where each value lives, by environment
- **Local dev:** root `.env.local` (you edit here) → the `PUBLIC_*` subset is copied
  into each app's `.env.local`; Tier-2 secrets go on `fleet-corgi-5` via
  `npx convex env set`.
- **Deployed:** Tier-1 in each Vercel project (Production); Tier-2 on the Convex
  **prod** deployment; Tier-3 in CI / local ops only.

> **Analytics no-op guard:** PostHog init is a no-op when `PUBLIC_POSTHOG_KEY` is
> unset, so a checkout of this repo with no analytics key just runs without
> tracking — nothing breaks, and local runs don't pollute prod analytics unless you
> opt in by setting the key locally.
