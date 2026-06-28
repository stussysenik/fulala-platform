# Fulala — Go-Live Runbook (QR ordering → kitchen)

The order loop is **scan QR → menu → order → kitchen board → staff advance → live
guest status**. This runbook is the exact sequence to take it live and the traps
that will silently break it. Verified end-to-end on `2026-06-28` (see
`apps/web-menu/scripts/verify-qr-loop.mjs`).

## Local phone-test (before go-live) — Cloudflare tunnel + cloud dev Convex

To scan with a **real phone against your local frontend**, the phone must reach
*both* the frontend and Convex. The Convex client runs in the phone's browser, so a
`127.0.0.1` backend is unreachable — use a **cloud dev** deployment, then tunnel only
the frontend:

```bash
cd apps/web-menu
npx convex dev                 # ONE-TIME: log in, pick a CLOUD dev deployment.
                               # Rewrites .env.local → PUBLIC_CONVEX_URL=https://<x>.convex.cloud
# Provision that dev deployment (idempotent):
npx convex run seed:seedMenu
npx convex run tables:seedSeating
npx convex run qrCodes:bulkGenerate
npx convex run settings:updateOrderingEnabled '{"enabled": true}'

# Two terminals:
pnpm dev                       # vite on :5173 (Convex dev already running from above)
pnpm dev:tunnel                # prints https://<random>.trycloudflare.com
```

Open the printed tunnel URL's **`/admin/seating`** on your laptop → codes encode the
tunnel origin (via the `location.origin` fallback) → scan with the phone. Verify the
backend first: `CONVEX_URL=https://<x>.convex.cloud node scripts/verify-qr-loop.mjs`.
`vite.config.ts` already allows `*.trycloudflare.com`. Quick tunnels are ephemeral —
the URL changes each run, so reprint after restarting the tunnel.

## 0. The one thing that breaks phone scans

Printed QR codes encode **`PUBLIC_QR_BASE_URL`** (falls back to the admin browser's
`location.origin`). If you print the sheet from `localhost` or a LAN IP, every code
points somewhere a guest's phone **cannot reach**. The seating page shows the active
base under the title — it must read **`https://menu.fulala.cz`** before you print.

## 1. Production environment variables (web-menu)

Set in Vercel → Project → Environment Variables (Production):

| Var | Value | Why |
|-----|-------|-----|
| `VITE_CONVEX_URL` / `PUBLIC_CONVEX_URL` | prod Convex URL | backend; build fails without it (`validate:env`) |
| `PUBLIC_QR_BASE_URL` | `https://menu.fulala.cz` | **canonical origin baked into QR codes** |
| `ADMIN_PASSWORD` | a strong secret | **default is `fulala2026` in code — change it** |

> Admin session cookies are `secure: true`, so admin login works on HTTPS (prod) and
> on `localhost`, but **NOT over plain `http://<LAN-IP>`** — don't run the kitchen
> board on a tablet via a bare LAN IP; use the HTTPS prod URL.

## 2. Deploy backend + frontend

```bash
cd apps/web-menu
npx convex deploy           # push Convex functions/schema to prod
# frontend deploys via Vercel on push to main (vercel.json: deploymentEnabled.main)
```

## 3. Provision data (once, against prod)

```bash
# from apps/web-menu, with prod CONVEX_URL in env:
npx convex run tables:seedSeating          # 2 floors / 12 tables (idempotent)
npx convex run qrCodes:bulkGenerate        # one active code per table
npx convex run settings:updateOrderingEnabled '{"enabled": true}'   # OFF by default!
```

`getOrderingEnabled` ships **false** — the menu shows "Ordering coming soon" until you
flip it on. This is also your **instant kill switch** (flip to `false` to stop orders
restaurant-wide; the guest UI flips live).

## 4. Print & place QR codes

1. Open `/admin/seating` on the **production URL** (so codes encode the prod origin).
2. Confirm the header reads **"Codes point to https://menu.fulala.cz/t/…"**.
3. `Print QR sheet` → one card per table (sidebar is hidden in print).
4. Place each code on its labelled table (2-1 … 3-3).

## 5. Smoke test with a real phone (acceptance)

Scan one code → menu loads with the right table badge → add an item → checkout →
order appears on `/admin/board` bound to that table → tap **Start/Ready/Serve** →
the phone updates live. Then **refresh the phone** mid-order — it must return to the
live tracker (not the menu).

Automated equivalent (run anytime against any deployment):
```bash
cd apps/web-menu && CONVEX_URL=<prod-or-local> node scripts/verify-qr-loop.mjs
```

## 6. Rotating a code

`Rotate` on `/admin/seating` mints a new token and **kills the old printed code**
immediately (old scans → "Code not valid"). Reprint that table after rotating.

## 7. Rollback

- **Stop orders now:** `settings:updateOrderingEnabled '{"enabled": false}'` (instant).
- **Bad frontend deploy:** redeploy the previous build in Vercel (instant).
- **Bad backend:** `npx convex deploy` the prior functions, or revert the commit and
  redeploy. Convex data is preserved across function deploys.
