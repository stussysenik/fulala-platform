# @fulala/local-api

Local HTTP API that mirrors the Convex function surface the frontend calls.

Runs alongside `vite dev` when `VITE_BACKEND=local`. The frontend's `useQuery` /
`useMutation` hooks transparently route here instead of to Convex.

## Start

```bash
pnpm --filter @fulala/local-api dev
# → http://localhost:3210
```

## Endpoints (grows as the frontend needs them)

| Method | Path | Convex equivalent |
|---|---|---|
| GET | `/menu/categories` | `menu:getCategories` |
| GET | `/menu/items` | `menu:getMenuItems` |
| GET | `/orders/board` | `orders:boardQuery` |
| GET | `/orders` | `orders:getAllOrders` |
| POST | `/orders` | `orders:createOrder` |
| GET | `/seating/floors` | `seating:getFloorPlans` |
| GET | `/seating/tables` | `seating:getTables` |

Add endpoints as you prototype — this is a living surface, not a contract.
The locked version gets hand-written into Convex functions.
