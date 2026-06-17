## Why

The marketing surface (`fulala.cz`) needed a distinctive brand voice and a few
moments of delight, and the owner needed a fast way to move between every surface
of the suite during local development. While building this, we also uncovered and
fixed real **local-dev instability** (port collisions, a dead Convex tunnel) that
was making the app look broken when the code was fine.

This change is **presentation + developer-experience only**. It touches no data
model and no production deployment, consistent with the platform guardrails
(localhost-first, owner-validated, no prod deploys).

## What Changes

- **NEW** Hero display face: `WDXL Lubrifont JP N` (Google Fonts) applied to the
  "Old School / New Soul" headline via a `--font-display` token + `.font-display`
  utility. Verified loaded (renders distinctly from the Poppins fallback).
- **NEW** Two hand-inked SVG **outline-draw** micro-animations on the home CTAs,
  one shared visual system (silent-luxury / Din Tai Fung intent, not 8-bit):
  - `MenuBubble.svelte` — dumpling + chopsticks speech bubble, "little love in every bite", on the **Zobrazit menu** CTA.
  - `StoryBubble.svelte` — watering can → growing sprout, "growing / together", on the **Náš příběh** CTA.
  - Technique: `pathLength="1"` + staggered `stroke-dashoffset` keyframes; replays on hover/focus; `prefers-reduced-motion` fallback.
- **NEW** `DevToggle.svelte` — an **owner-only** ⌘/Ctrl+K command palette gated
  behind `import.meta.env.DEV` (dead-code-eliminated from prod). Jumps to the full
  suite (apps, public pages, admin console) plus **live-ops deep links**.
- **MODIFIED** `admin/orders` reads `?status=` from the URL so the palette can
  deep-link straight to a live, filtered status board.
- **MODIFIED (local dev stabilization)**:
  - `web-site` vite → `port: 5181, strictPort: true` (was 5175, silently drifting onto another project's `:5176`).
  - `web-menu` vite → `port: 5180, strictPort: true, host: true` (was unset → drifting to 5173, so the `/menu` iframe found nothing).
  - `web-site/.env.local` `PUBLIC_CONVEX_URL` → `http://127.0.0.1:3210` (the QR-demo Cloudflare tunnel had expired → `ERR_NAME_NOT_RESOLVED` broke every Convex query/admin); `PUBLIC_LIVE_MENU_URL` → `127.0.0.1:5180` (avoid IPv6 squatter).
- **MODIFIED** Bubble paper fills set to pure white (`#ffffff`) per owner note;
  page background was already `#FFFFFF`.

## Out of Scope / Future (captured, not built here)

The owner's north-star — a from-zero **DuckDB self-accounting / provisioning
layer adhering to Czech restaurant law**, a typed **event-based sync loop**
(generics / pattern-matching, possibly ReScript) wiring sync+async flows, order
**type** modelling (dine-in / to-go / stand-in), a QR **failure/diagnostics** log,
and a **scanner view** — is a multi-phase capability that does **not** exist in the
current data model. It belongs in its own OpenSpec change(s) with a spec, phased
tasks, and owner validation before any code. Recorded here so the intent is not
lost; the Cmd+K palette only links to surfaces that actually exist today.

## Notes for remote push

- No secrets are committed: `.env.local` (Convex instance-secret) is gitignored;
  `.gitignore` blocks `.env` / `.env.*` (keeps `.env.example`) and `backups/`.
- Required env for any other machine/CI is documented in each app's
  `.env.example` (`PUBLIC_CONVEX_URL`, `PUBLIC_LIVE_MENU_URL`,
  `PUBLIC_CONVEX_SITE_URL`, `CONVEX_DEPLOYMENT`). Nothing else is needed from
  `.env` to push.
