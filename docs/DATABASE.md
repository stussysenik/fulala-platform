# Database — one Convex project, the superset of all three

**TL;DR.** Fulala used to run on **three** separate Convex databases. We are
collapsing them into **one** Convex project — `packages/backend` — and that one
schema is the **superset**: it holds every live domain from all three. Both
`fulala.cz` and `fulala.cz/menu` (plus admin + TV displays) run off this single
backend from now on. The old two production deployments get exported and retired.

> Schema: `packages/backend/convex/schema.ts`. Canonical decisions & rationale:
> `docs/ARCHITECTURE.md` §1–2.

## Where we came from (the "octopus")

| Source | Was behind | Prod deployment | Role |
|---|---|---|---|
| `apps/web-menu/convex` | the live menu / TV | `cheery-setter-27` | menu, TV displays, QR ordering, business lines |
| `apps/web-site/convex` | `fulala.cz` | `jovial-perch-285` | marketing, reservations, gallery/CMS, admin |
| `packages/backend/convex` (draft) | — (new) | none | ordering core only |

The trap: the **same concept was modeled three different ways** — three order
models (`backend.orders`+`orderItems`, `site.orders`, `menu.customerOrders`), two
`categories`, two `menuItems`, two `qrCodes`, two `tables`, two `siteSettings`.
A superset is **not** a dumb union of ~39 tables. It's **one canonical table per
concept**, with the other variants' useful fields folded in.

## Canonical decisions (what wins when they disagreed)

| Topic | Canonical rule | Legacy handling |
|---|---|---|
| Money | integer haléř (`Cents`) | whole-CZK legacy values ×100 at migration |
| Names | `{cs, en, zh?}` object | flat `title`/`nameLocal`/`nameChinese` mapped in |
| Orders | `orders` + separate `orderItems` table | embedded `items[]` + `customerOrders` collapse in |
| VAT | one `vatConfig` singleton (12% inclusive), snapshot per line | legacy 21%/10% **recomputed**, not converted (F3) |
| Auth | **Convex Auth** (`authTables`) | `adminUsers`/`adminSessions` + SHA-256 retired (F4) |
| Settings | one `settings` KV table | both apps' `siteSettings` merge in |

## Table-by-table reconciliation

### A. Canonical core — kept, others fold in
| Concept | Canonical table | Folded in from legacy |
|---|---|---|
| Categories | `categories` | site `description`; menu `subtitle` |
| Menu items | `menuItems` | menu `dietaryTags`, `isFeatured`, `isSweet`, `portionGrams`, `servingSize`, `nutritionalHighlights`, `itemCode`, `priceTiers`, `optionGroups` |
| Orders | `orders` + `orderItems` | replaces `site.orders` and `menu.customerOrders` |
| Tables | `tables` | site `shape`, `position`, `floorId` (floor-plan editor) |
| QR codes | `qrCodes` | site `type`, `url`, `lastScannedAt` |
| Payments | `payments`, `webhookEvents` | (new only) |
| VAT | `vatConfig` | (new only) |

### B. Whole domains carried over (were missing from the draft)
- **From site:** `reservations`, `media`, `storyContent` (CMS), `galleryItems`,
  `floorPlans`.
- **From menu:** `displayLayouts`, `displayVersions`, `themePresets`,
  `displayAnalytics`, `analyticsAggregates`, `eventPackages`, `cateringMenus`,
  `schoolMeals`, `menuArchive`.

### C. Auth — replaced, not carried
`adminUsers` + `adminSessions` → **Convex Auth** (`authTables` + a `users` table
extended with `role`/`isActive`). Config in `convex/auth.ts` + `auth.config.ts`;
routes added in `convex/http.ts`.

### D. Carried but flagged `LEGACY — verify`
- `syncState`, `dailySnapshots` — Google-Sheets sync era. Kept so migration
  loses nothing; **confirm the Sheets sync is still used** before relying on them.
- `displayAnalytics` / `analyticsAggregates` — the TV reconnect loop
  re-subscribing to these is the suspected cause of the prod free-tier burn
  (~1M calls). Re-audit subscription patterns before prod.

## Data migration (separate from the schema — do this when wiring prod data)

The schema union above is safe to build now. Moving the *data* is the careful part:

1. **Owner** runs `convex export --include-file-storage` on each prod deployment
   (`cheery-setter-27`, `jovial-perch-285`). Existing `backups/*.zip` lack blobs
   (F2) — re-export with the flag.
2. Pure mapping functions reshape each legacy schema → canonical: resolve
   `category` slug → `categoryId`, re-mint cross-source ids + rewrite FKs, ×100
   whole-CZK → Cents, **discard legacy tax and recompute at 12%**, collapse the
   three order models into `orders`+`orderItems`.
3. Load into the unified deployment via idempotent seed (upsert by natural key).
4. Images: `import --replace`, remap old→new `storageId` by `(filename,contentType)`.

## Status

- [x] Superset schema built (`packages/backend/convex/schema.ts`) — typechecks.
- [x] Convex Auth wired (`auth.ts`, `auth.config.ts`, `http.ts`).
- [ ] Backend's local Convex deployment provisioned (owner: `npx convex dev` →
      "Start without an account").
- [ ] Functions ported onto the superset (orders/menu/qr/payments already exist;
      reservations/CMS/gallery/displays still to add).
- [ ] Apps repointed at `packages/backend` (delete `apps/*/convex`).
- [ ] Prod data migrated + old deployments retired.
