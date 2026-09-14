# @fulala/local-api

Local HTTP API that mirrors the Convex function surface the frontend calls.

Runs alongside `vite dev` when `VITE_BACKEND=local`. The frontend's `useQuery` /
`useMutation` hooks transparently route here instead of to Convex via
`src/lib/local-backend/fake-convex-client.ts`.

## Start

```bash
pnpm --filter @fulala/local-api dev
# → http://localhost:3210
```

Or let the Vite plugin spawn it automatically:

```bash
cd apps/web-menu && VITE_BACKEND=local pnpm dev
```

## Endpoints

All responses are snake_case → camelCase transformed and include `_id` (aliased
to `id`) so the Convex-written UI reads them unchanged.

### Menu

| Method | Path | Convex equivalent |
|---|---|---|
| GET | `/menu/full` | `menu:getFullMenu` |
| GET | `/menu/categories` | `menu:getCategories` |
| GET | `/menu/items` | `menu:getMenuItems` |
| GET | `/menu/items/:id` | `menu:getMenuItem` |
| POST | `/menu/categories` | `menu:createCategory` |
| POST | `/menu/items` | `menu:createMenuItem` |
| PATCH | `/menu/items/:id` | `menu:updateMenuItem` |
| DELETE | `/menu/items/:id` | `menu:deleteMenuItem` |
| POST | `/menu/items/:id/toggle` | `menu:toggleAvailability` |

### Seating & QR codes

| Method | Path | Convex equivalent |
|---|---|---|
| GET | `/seating/floors` | `tables:listFloors` |
| GET | `/seating/tables` | `tables:listTables` |
| POST | `/seating/seed` | `tables:seedSeating` |
| POST | `/seating/tables` | `tables:createTable` |
| GET | `/seating/qr-codes?active=true` | `qrCodes:listActive` |
| POST | `/seating/tables/:tableId/qr` | `qrCodes:generateForTable` |
| POST | `/seating/qr/bulk` | `qrCodes:bulkGenerate` |
| POST | `/seating/qr/:id/rotate` | `qrCodes:rotate` |
| POST | `/seating/qr/:id/deactivate` | `qrCodes:deactivate` |
| GET | `/seating/resolve/:token` | `qrCodes:resolveToken` |
| POST | `/seating/open-session` | `seating:openSessionFromScan` |

### Orders, reservations, ledger, counters

| Method | Path | Convex equivalent |
|---|---|---|
| GET | `/orders/board` | `kds:listKitchen` |
| GET | `/orders` | `orders:getOrders` |
| POST | `/orders` | `orders:createOrder` |
| GET | `/orders/:id` | `orders:getOrderById` |
| PATCH | `/orders/:id` | `orders:updateOrder` |
| GET | `/reservations` | `reservations:list` |
| GET | `/ledger/:orderId` | `orderLedger:getForOrder` |
| GET | `/orders/counter/:dayKey` | (order counter) |

## Database

The DB lives at `packages/local-db/.local/data.db`. Reset and re-seed:

```bash
pnpm db:reset   # push schema + seed 81 menu items + 12 tables
```

Add endpoints as you prototype — this is a living surface, not a contract.
The locked version gets hand-written into Convex functions.
