# Tasks — hero-identity-and-dev-launcher

Status: **implemented, pending owner visual validation** (localhost).
Do not delete after archive — this is build history.

## 1. Hero brand voice
- [x] Add `WDXL Lubrifont JP N` (Google Fonts link in `app.html`)
- [x] `--font-display` token + `.font-display` utility in `app.css`
- [x] Apply to "Old School / New Soul" headline, scale up sizes
- [x] Verify font actually loads (measured vs Poppins fallback)

## 2. CTA outline-draw micro-animations
- [x] `MenuBubble.svelte` — dumpling + chopsticks, "little love in every bite"
- [x] `StoryBubble.svelte` — watering can → sprout, "growing / together"
- [x] Shared `pathLength="1"` draw technique + `prefers-reduced-motion` fallback
- [x] Wire into home CTAs (`.menu-cta` / `.story-cta` wrappers)
- [x] Bubble paper fill → pure white per owner note
- [x] Visual check: hover draws the bubble (verified via screenshot)

## 3. ⌘K owner-only dev launcher
- [x] `DevToggle.svelte` gated by `import.meta.env.DEV`
- [x] Full suite list: apps, public pages, admin console
- [x] Arrow-key nav + Enter/Esc, grouped, search
- [x] Live-ops deep links (orders by status, QR codes, floor plan)
- [x] `admin/orders` reads `?status=` for deep-linkable live boards
- [x] Visual check: ⌘K opens, grouped, styled (verified via screenshot)

## 4. Local-dev stabilization
- [x] `web-site` vite: `port 5181 + strictPort`
- [x] `web-menu` vite: `port 5180 + strictPort + host`
- [x] `.env.local`: `PUBLIC_CONVEX_URL` → local `127.0.0.1:3210`
- [x] `.env.local`: `PUBLIC_LIVE_MENU_URL` → `127.0.0.1:5180` (IPv4)
- [x] Confirm `/`, `/menu`, `/admin/login` return 200 on `:5181`
- [x] Confirm no secrets tracked/staged before push

## 5. Owner validation (open)
- [ ] Visually confirm hero font + both CTA bubbles in a fresh tab at `http://127.0.0.1:5181`
- [ ] Confirm `/menu` iframe loads once `pnpm dev:menu` is running on `:5180`
- [ ] Per-page responsive pass (owner flagged; not audited this session)
- [ ] Then archive: `openspec archive hero-identity-and-dev-launcher`

## Future (separate OpenSpec change — do not start here)
- [ ] DuckDB self-accounting / CZ-law provisioning layer
- [ ] Typed event-based sync loop (sync+async, generics/pattern-matching / ReScript)
- [ ] Order types (dine-in / to-go / stand-in) in the data model
- [ ] QR failure/diagnostics log + scanner view
