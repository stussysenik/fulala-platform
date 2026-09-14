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
    const url = mapMutationToRoute(this.baseUrl, name);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(args),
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

// ── route mapping ──────────────────────────────────────────────────────────
// Convex UDF name → local HTTP route.
// e.g. "kds:listKitchen" → GET /orders/board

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
    case "menu:getMenuCategories":
      return `${base}/menu/categories`;
    case "menu:getMenuItems":
      return `${base}/menu/items${qs ? `?${qs}` : ""}`;
    case "menu:getMenuItem":
      return `${base}/menu/items/${args.id ?? ""}`;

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
      return `${base}/seating/qr-codes`;
    case "seating:listOpenSessions":
      return `${base}/seating/tables`; // approximation

    // reservations
    case "reservations:list":
      return `${base}/reservations${qs ? `?${qs}` : ""}`;

    // ledger
    case "orderLedger:getForOrder":
      return `${base}/ledger/${args.orderId ?? ""}`;

    // settings
    case "settings:getSettings":
      return `${base}/health`;
    case "settings:getOrderingEnabled":
      return `${base}/health`;
    case "settings:getHolidayPrefs":
      return `${base}/health`;

    // auth
    case "auth:getUser":
      return `${base}/health`;

    default:
      console.warn(`[local-client] unmapped query: ${name}`);
      return `${base}/health`;
  }
}

function mapMutationToRoute(base: string, name: string): string {
  // Most mutations POST to a resource collection or specific item.
  if (name.startsWith("orders:")) return `${base}/orders`;
  if (name.startsWith("menu:")) return `${base}/menu/items`;
  if (name.startsWith("kds:")) return `${base}/orders/board`;
  if (name.startsWith("seating:")) return `${base}/seating/tables`;
  if (name.startsWith("reservations:")) return `${base}/reservations`;
  return `${base}/orders`;
}

function mapActionToRoute(base: string, name: string): string {
  if (name.startsWith("payments:")) return `${base}/orders`;
  if (name.startsWith("analytics:")) return `${base}/health`;
  return `${base}/orders`;
}
