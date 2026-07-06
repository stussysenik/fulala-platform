## Handoff state (as of this session)

**Parity is GREEN.** `node scripts/menu-parity.mjs` → both sides emit the SAME manifest:
`content=9b547f160070  images=f0dc232b4a13  MANIFEST=ed91201335610160f9ca7eb1d494da15cc7de1d4ae9c32daec353f85f6434a53`.
Dev `fleet-corgi-5` now serves menu content + images byte-identical to `menu.fulala.cz`
(`cheery-setter-27`). What is DONE vs REMAINING is marked below.

**The key discovery this session** (must not be re-lost): live serves item photos from
**Convex storage** (`imageStorageId` → a stable public `…convex.cloud/api/storage/<uuid>`
URL, resolved by `resolveImageUrl` in `convex/menu.ts`). The old backup zip used **stale,
partly-wrong static paths** (`/images/menu/0625_MQ.webp` was reused across different
dishes). So `imageUrl` is a **pointer, not customer bytes** — its string can never match
across deployments if storage-backed. The fix: rebuild dev `menuItems` **from live's
`getMenuItems` output**, keeping live's resolved storage `imageUrl` and DROPPING
`imageStorageId`, so dev serves the exact same bytes (cross-origin from live storage).

## 1. Parity gate script — DONE

- [x] 1.1 `scripts/menu-parity.mjs` added; live source pinned to `cheery-setter-27` URL.
- [x] 1.2 Content manifest (drop `_id`/`_creationTime`/`addedAt`/`lastModifiedAt`/
  `modificationCount`/`imageStorageId`, remap `categoryId`→name, sorted-key JSON, stable
  row sort). Includes `imageUrl` (now a portable absolute URL).
- [x] 1.3 Image manifest: resolve each item's `imageUrl` to bytes (http fetch / static
  file / data-URI) and SHA-256 per item — the honest "same photo" check.
- [x] 1.4 Anti-decoy guard: `query()` refuses `tremendous-herring-890`; never calls `--prod`.
- [x] 1.5 On mismatch prints per-row + per-image drift, exits non-zero; on match exits 0.

## 2. Bring dev to parity (mirror) — DONE

- [x] 2.1 Confirmed live source = `cheery-setter-27` (menu.fulala.cz HTML preconnect);
  the `cheery-setter-27_LIVE_*.zip` backup is STALE for images — do not trust it.
- [x] 2.2 Imported into `fleet-corgi-5` (stripped `_id`/`_creationTime`, `categoryId`
  remapped by name): `categories` (from live), then `menuItems` (from live `getMenuItems`,
  `imageStorageId` dropped so live's storage `imageUrl` is served).
- [ ] 2.3 Re-assert preserved after the mirror: `adminUsers`, `tables`, `qrCodes`,
  `customerOrders`, `orderLedger` row counts unchanged. (Verified earlier in-session for
  the first mirror; re-run one export+count to confirm after the second menuItems import.)

## 3. Verify — GATE DONE, visual REMAINING

- [x] 3.1 `node scripts/menu-parity.mjs` → exit 0, manifests equal. ✅
- [ ] 3.2 Negative check: point the gate at the decoy and confirm it refuses / reports
  drift (proves discrimination). `tremendous-herring-890 getMenuItems` = 11 ≠ 28.
- [ ] 3.3 Boot web-menu (Node 20) and load `/tv-noodles`, `/tv-dumplings`, `/tv-info`;
  confirm rendered items + photos match `menu.fulala.cz`. (Browser MCP was blocked by an
  already-open Chrome profile — relaunch with `--isolated` or close the running Chrome.)

## 4. Decisions to finalize next session

- [ ] 4.1 **Image hosting for the dev mirror.** Current approach: dev items point
  `imageUrl` at live's public storage URLs (cross-origin, byte-identical, zero-drift, no
  auth). Alternative "heavier/production" approach: upload each live image into dev's OWN
  storage (`menu.generateImageUploadUrl`) and repoint `imageStorageId`. For a localhost
  mirror the cross-origin URL is sufficient; decide if the heavier path is wanted.
- [ ] 4.2 **`siteSettings` byte parity** is not yet in the gate (no public "get-all"
  query; `section-config`/`theme`/`page-settings` verified manually earlier). Add a
  parity check if a public getter exists, or export-compare.

## 5. Document & land — REMAINING

- [ ] 5.1 `docs/DEPLOYMENTS.md`: add the parity command + decoy warning (`--prod` →
  `tremendous-herring-890`; real source = `cheery-setter-27`, query via `/api/query`).
- [ ] 5.2 Commit `scripts/menu-parity.mjs` and this change.
- [ ] 5.3 Run the gate after any live menu edit; it is the acceptance for "localhost
  matches menu.fulala.cz".
