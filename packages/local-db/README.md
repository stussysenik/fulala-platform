# @fulala/local-db

Local Drizzle + SQLite backend for **fearless data-feature prototyping**.

**NOT FOR PRODUCTION.** Production is Convex. See [DECISIONS.md](../../docs/DECISIONS.md) D24.

## Why

Convex deploys to cloud dev — local work mutates shared state. This package gives you a
local SQLite database you can seed, wipe, migrate, and break without consequences. When a
data model is locked here, the Convex equivalent is written by hand.

## Workflow

```bash
# From repo root
pnpm db:reset     # wipe + recreate schema + seed (start here)
pnpm db:push      # recreate tables (no seed)
pnpm db:seed      # re-seed (keeps existing tables)
```

## What's in it

| Table | Mirrors |
|---|---|
| `categories` | `convex/schema.ts → categories` |
| `menu_items` | `convex/schema.ts → menuItems` |
| `customer_orders` | `convex/schema.ts → customerOrders` (the spine) |
| `order_payments` | `convex/schema.ts → orderPayments` |
| `order_ledger` | `convex/schema.ts → orderLedger` |
| `ledger_head` | `convex/schema.ts → ledgerHead` |
| `order_counters` | `convex/schema.ts → orderCounters` |
| `floor_plans`, `tables`, `qr_codes`, `table_seating` | seating/commerce |
| `reservations`, `admin_users`, `admin_sessions`, `login_attempts` | auth/CMS |
| `media`, `gallery_items`, `story_content` | web-site CMS |

## Querying

```ts
import { db, menuItems, categories } from "@fulala/local-db";
import { eq } from "drizzle-orm";

const items = await db.select().from(menuItems).where(eq(menuItems.isAvailable, true));
```

Drizzle's query builder is the same API regardless of driver — code you write here ports
to Convex's patterns (or Turso/Postgres) by swapping the data-access layer, not the queries.

## Discipline

- Prototype data features here first.
- Never experiment on a Convex deployment for schema changes.
- When the model is locked, write the Convex equivalent by hand.
- No transpiler. No runtime toggle. Convex is the only production backend.
