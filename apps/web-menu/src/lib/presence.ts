import { browser } from "$app/environment";
import { get } from "svelte/store";
import { useMutation } from "$lib/convex";
import { api } from "../../convex/_generated/api";
import { orderSessionId } from "$lib/stores/order";
import { adminSession } from "$lib/auth/session";

/**
 * Starts a presence heartbeat loop. Call once per page (layout or page
 * component). Sends a heartbeat every 10s with the current page path and,
 * for guests, the table they are bound to. The server treats a row without a
 * heartbeat for 30s as gone, so a 10s interval gives comfortable headroom.
 *
 * Returns a stop() function. The interval is cleared on call.
 *
 * @param opts.kind  "guest" | "admin"
 * @param opts.path  current page path (e.g. $page.url.pathname)
 * @param opts.tableId  guest's bound table (from QR scan)
 * @param opts.tableLabel  denormalized label for the feed
 */
export function startPresence(opts: {
  kind: "guest" | "admin";
  path: string;
  tableId?: string;
  tableLabel?: string;
}): () => void {
  if (!browser) return () => {};

  const heartbeat = useMutation(api.presence.heartbeat);
  const sid = get(orderSessionId) || crypto.randomUUID();
  const tableId = opts.tableId || undefined;
  const tableLabel = opts.tableLabel || undefined;

  // Fire immediately so the feed shows the visitor within one tick.
  void heartbeat({
    sessionId: sid,
    kind: opts.kind,
    tableId: tableId as never,
    tableLabel,
    path: opts.path,
    userAgent: navigator.userAgent.slice(0, 120),
  });

  const id = setInterval(() => {
    void heartbeat({
      sessionId: sid,
      kind: opts.kind,
      tableId: tableId as never,
      tableLabel,
      path: opts.path,
    });
  }, 10_000);

  // Best-effort: the server-side janitor sweeps stale rows, so we don't
  // need to do anything special on unload — just keep the listener minimal.
  const onHide = () => {};
  document.addEventListener("visibilitychange", onHide);

  return () => {
    clearInterval(id);
    document.removeEventListener("visibilitychange", onHide);
  };
}

/** Derive the right presence kind from the admin session store. */
export function presenceKind():
  | { kind: "admin" }
  | { kind: "guest" } {
  const s = get(adminSession);
  return s ? { kind: "admin" as const } : { kind: "guest" as const };
}
