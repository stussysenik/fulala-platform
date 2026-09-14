/**
 * Fake ConvexClient — routes queries/mutations/actions to the local Hono API.
 *
 * The real Convex client (convex/browser) opens a websocket. This fake one uses
 * `getFunctionName()` to extract the UDF path from a FunctionReference, maps it
 * to a local HTTP route, and fetches. The existing useQuery/useMutation hooks in
 * $lib/convex talk to this exactly like the real client — same method names,
 * same callback signatures — so the UI code is unchanged.
 */
import { getFunctionName } from "convex/server";
import type { FunctionReference } from "convex/server";

const LOCAL_API_URL = import.meta.env.VITE_LOCAL_API_URL ?? "http://localhost:3210";

type QueryCallback = (result: any) => void;
type ErrorCallback = (error: Error) => void;

export class ConvexClient {
  private baseUrl: string;
  private pollIntervals = new Map<string, ReturnType<typeof setInterval>>();

  constructor(_url?: string) {
    this.baseUrl = LOCAL_API_URL;
  }

  /**
   * Subscribe to a query — mirrors ConvexClient.onUpdate().
   * Returns an unsubscribe function.
   */
  onUpdate(
    query: FunctionReference<"query">,
    args: Record<string, unknown>,
    onResult: QueryCallback,
    onError?: ErrorCallback,
  ): () => void {
    const name = getFunctionName(query);
    const url = mapQueryToRoute(this.baseUrl, name, args);

    const fetchData = async () => {
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        onResult(data);
      } catch (err) {
        onError?.(err as Error);
      }
    };

    // Initial fetch + poll every 2s for "reactive-ish" updates.
    fetchData();
    const interval = setInterval(fetchData, 2000);
    const key = `${name}:${JSON.stringify(args)}`;
    this.pollIntervals.set(key, interval);

    return () => {
      clearInterval(interval);
      this.pollIntervals.delete(key);
    };
  }

  /**
   * Execute a mutation — mirrors ConvexClient.mutation().
   */
  async mutation(
    mutation: FunctionReference<"mutation">,
    args: Record<string, unknown>,
  ): Promise<any> {
    const name = getFunctionName(mutation);
    const { url, method, body } = mapMutationToRoute(this.baseUrl, name, args);
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Mutation ${name} failed: HTTP ${res.status}`);
    return res.json();
  }

  /**
   * Execute an action — mirrors ConvexClient.action().
   */
  async action(
    action: FunctionReference<"action">,
    args: Record<string, unknown>,
  ): Promise<any> {
    const name = getFunctionName(action);
    const url = mapActionToRoute(this.baseUrl, name);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(args),
    });
    if (!res.ok) throw new Error(`Action ${name} failed: HTTP ${res.status}`);
    return res.json();
  }

  /**
   * Convex local query result API (used by some internal paths).
   */
  localQueryResult(_udfPath: string, _args: any): any {
    return null;
  }

  localQueryDURATION_MS(..._args: any[]): number {
    return 0;
  }

  localQueryLogs(_udfPath: string, _args: any): any {
    return null;
  }

  close() {
    for (const interval of this.pollIntervals.values()) {
      clearInterval(interval);
    }
    this.pollIntervals.clear();
  }
}

// ── query routing ──────────────────────────────────────────────────────────
// Convex UDF name → local HTTP route.

function mapQueryToRoute(
  base: string,
  name: string,
  args: Record<string, unknown>,
): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(args)) {
    if (v !== undefined && v !== null && k !== "token") {
      params.set(k, String(v));
    }
  }
  const qs = params.toString();

  switch (name) {
    // menu
    case "menu:getCategories":
      return `${base}/menu/categories`;
    case "menu:getMenuItems":
      return `${base}/menu/items${qs ? `?${qs}` : ""}`;
    case "menu:getMenuItem":
      return `${base}/menu/items/${args.id ?? ""}`;
    case "menu:getFullMenu":
      return `${base}/menu/full`;
    case "menu:getCategoryWithItems":
      return `${base}/menu/categories`;

    // orders / board
    case "orders:boardQuery":
      return `${base}/orders/board${qs ? `?${qs}` : ""}`;
    case "orders:getAllOrders":
    case "orders:getOrders":
      return `${base}/orders${qs ? `?${qs}` : ""}`;
    case "orders:getOrderById":
      return `${base}/orders/${args.id ?? ""}`;
    case "kds:listKitchen":
      return `${base}/orders/board${qs ? `?${qs}` : ""}`;

    // seating
    case "seating:getFloorPlans":
      return `${base}/seating/floors`;
    case "seating:getTables":
      return `${base}/seating/tables`;
    case "seating:getQrCodes":
    case "qrCodes:listActive":
      return `${base}/seating/qr-codes?active=true`;
    case "seating:listOpenSessions":
      return `${base}/seating/tables`;
    case "qrCodes:resolveToken":
      return `${base}/seating/resolve/${args.token ?? ""}`;

    // tables
    case "tables:listFloors":
      return `${base}/seating/floors`;
    case "tables:listTables":
      return `${base}/seating/tables`;
    case "tables:getTable":
      return `${base}/seating/tables`;

    // reservations
    case "reservations:list":
      return `${base}/reservations${qs ? `?${qs}` : ""}`;

    // ledger
    case "orderLedger:getForOrder":
      return `${base}/ledger/${args.orderId ?? ""}`;

    // settings
    case "settings:getSettings":
    case "settings:getOrderingEnabled":
    case "settings:getHolidayPrefs":
    case "settings:getPresets":
    case "settings:getMenuSchedule":
    case "settings:getCustomerInfo":
      return `${base}/health`;

    // auth
    case "auth:getUser":
      return `${base}/health`;

    default:
      console.warn(`[local-client] unmapped query: ${name}`);
      return `${base}/health`;
  }
}

// ── mutation routing ───────────────────────────────────────────────────────
// Returns { url, method, body } so the client can dispatch correctly.

interface MutationRoute {
  url: string;
  method: string;
  body: Record<string, unknown>;
}

function mapMutationToRoute(
  base: string,
  name: string,
  args: Record<string, unknown>,
): MutationRoute {
  // Strip the token — local backend has no auth guard.
  const { token: _token, ...data } = args;

  switch (name) {
    // ── menu ──────────────────────────────────────────────────────────
    case "menu:createMenuItem":
      return { url: `${base}/menu/items`, method: "POST", body: data };
    case "menu:updateMenuItem":
      return { url: `${base}/menu/items/${data.id}`, method: "PATCH", body: stripId(data) };
    case "menu:deleteMenuItem":
      return { url: `${base}/menu/items/${data.id}`, method: "DELETE", body: {} };
    case "menu:toggleAvailability":
      return { url: `${base}/menu/items/${data.id}/toggle`, method: "POST", body: {} };
    case "menu:createCategory":
      return { url: `${base}/menu/categories`, method: "POST", body: data };
    case "menu:updateCategory":
      return { url: `${base}/menu/categories/${data.id}`, method: "PATCH", body: stripId(data) };
    case "menu:generateImageUploadUrl":
      // No-op: the UI falls back to a data URL when this returns nothing useful.
      return { url: `${base}/health`, method: "POST", body: {} };

    // ── seating / tables ──────────────────────────────────────────────
    case "tables:seedSeating":
      return { url: `${base}/seating/seed`, method: "POST", body: {} };
    case "tables:createTable":
      return { url: `${base}/seating/tables`, method: "POST", body: data };
    case "tables:updateTable":
      return { url: `${base}/seating/tables/${data.tableId}`, method: "PATCH", body: stripKey(data, "tableId") };
    case "tables:setTableStatus":
      return { url: `${base}/seating/tables/${data.tableId}`, method: "PATCH", body: { status: data.status } };

    // ── QR codes ──────────────────────────────────────────────────────
    case "qrCodes:generateForTable":
      return { url: `${base}/seating/tables/${data.tableId}/qr`, method: "POST", body: {} };
    case "qrCodes:rotate":
      return { url: `${base}/seating/qr/${data.qrCodeId}/rotate`, method: "POST", body: {} };
    case "qrCodes:deactivate":
      return { url: `${base}/seating/qr/${data.qrCodeId}/deactivate`, method: "POST", body: {} };
    case "qrCodes:bulkGenerate":
      return { url: `${base}/seating/qr/bulk`, method: "POST", body: {} };

    // ── orders / KDS ──────────────────────────────────────────────────
    case "orders:submitOrder":
    case "orders:createOrder":
      return { url: `${base}/orders`, method: "POST", body: data };
    case "orders:updateOrder":
    case "orders:cancelOrder":
      return { url: `${base}/orders/${data.id ?? data.orderId}`, method: "PATCH", body: stripKey(data, "id", "orderId") };
    case "kds:advance":
    case "kds:complete":
      return { url: `${base}/orders/${data.id ?? data.orderId}`, method: "PATCH", body: stripKey(data, "id", "orderId") };

    // ── reservations ──────────────────────────────────────────────────
    case "reservations:create":
      return { url: `${base}/reservations`, method: "POST", body: data };
    case "reservations:update":
      return { url: `${base}/reservations/${data.id}`, method: "PATCH", body: stripId(data) };

    // ── fallback ─────────────────────────────────────────────────────
    default: {
      // Prefix-based fallback for anything not explicitly mapped.
      if (name.startsWith("orders:")) return { url: `${base}/orders`, method: "POST", body: data };
      if (name.startsWith("menu:")) return { url: `${base}/menu/items`, method: "POST", body: data };
      if (name.startsWith("seating:")) return { url: `${base}/seating/tables`, method: "POST", body: data };
      if (name.startsWith("reservations:")) return { url: `${base}/reservations`, method: "POST", body: data };
      console.warn(`[local-client] unmapped mutation: ${name}`);
      return { url: `${base}/health`, method: "POST", body: data };
    }
  }
}

function mapActionToRoute(base: string, name: string): string {
  if (name.startsWith("payments:")) return `${base}/orders`;
  if (name.startsWith("analytics:")) return `${base}/health`;
  return `${base}/orders`;
}

// ── helpers ───────────────────────────────────────────────────────────────

function stripId(data: Record<string, unknown>): Record<string, unknown> {
  const { id, ...rest } = data;
  return rest;
}

function stripKey(data: Record<string, unknown>, ...keys: string[]): Record<string, unknown> {
  const rest = { ...data };
  for (const k of keys) delete rest[k];
  return rest;
}
