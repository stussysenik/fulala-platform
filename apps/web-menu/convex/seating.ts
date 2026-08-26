import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { pragueDayKey } from "./lib/ids";
import { requireRole, WAITER_PLUS } from "./auth";

/**
 * Open (or resume) a table-scoped session from a scanned QR token.
 *
 * Security (qr-provisioning spec): only an *active* token opens a session, and the
 * session is bound to exactly one table — a guest cannot order against another
 * table's tab. Idempotent (fixes F5): re-scanning the same active code returns the
 * existing open session instead of inflating counts / creating duplicates.
 */
export const openSessionFromScan = mutation({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    const code = await ctx.db
      .query("qrCodes")
      .withIndex("by_token", (q) => q.eq("token", token))
      .unique();
    if (!code) {
      return { valid: false as const, code: "not_found" as const, reason: "This code was never issued." };
    }
    if (!code.isActive) {
      // The code exists but was rotated out — a guest scanning an old photo
      // must be told the code changed, not just "invalid" (qr-rotation).
      return { valid: false as const, code: "inactive" as const, reason: "This code has changed." };
    }
    const table = await ctx.db.get(code.tableId);
    if (!table || !table.isActive) {
      return { valid: false as const, code: "table_unavailable" as const, reason: "This table is not available." };
    }

    // Scan tracking — recorded once per resolve, before idempotent session reuse.
    await ctx.db.patch(code._id, {
      scansCount: code.scansCount + 1,
      lastScannedAt: Date.now(),
    });

    // Idempotent: an already-open session for this table is reused.
    const open = await ctx.db
      .query("tableSessions")
      .withIndex("by_table", (q) => q.eq("tableId", table._id).eq("status", "open"))
      .first();
    if (open) {
      return {
        valid: true as const,
        sessionId: open._id,
        tableId: table._id,
        label: table.label,
        seq: open.seq,
        resumed: true,
      };
    }

    // New session: daily seating order = Nth party at this table today.
    const dayKey = pragueDayKey();
    const todays = await ctx.db
      .query("tableSessions")
      .withIndex("by_table_day", (q) => q.eq("tableId", table._id).eq("dayKey", dayKey))
      .collect();
    const seq = todays.length + 1;
    const now = Date.now();
    const sessionId = await ctx.db.insert("tableSessions", {
      tableId: table._id,
      dayKey,
      seq,
      openedViaToken: token,
      status: "open",
      openedAt: now,
    });
    await ctx.db.patch(table._id, { status: "occupied", updatedAt: now });

    return {
      valid: true as const,
      sessionId,
      tableId: table._id,
      label: table.label,
      seq,
      resumed: false,
    };
  },
});

/** Close a session on settle; frees the table. Staff-only (waiter+): closing a
 * session frees a table, so it must never be callable by an anonymous client. */
export const closeSession = mutation({
  args: {
    token: v.optional(v.string()),
    sessionId: v.id("tableSessions"),
    partySize: v.optional(v.number()),
  },
  handler: async (ctx, { token, sessionId, partySize }) => {
    await requireRole(ctx, token, WAITER_PLUS);
    const session = await ctx.db.get(sessionId);
    if (!session || session.status === "closed") return;
    const now = Date.now();
    await ctx.db.patch(sessionId, {
      status: "closed",
      closedAt: now,
      ...(partySize !== undefined ? { partySize } : {}),
    });
    await ctx.db.patch(session.tableId, { status: "available", updatedAt: now });
  },
});

/** Open sessions across all tables (for the live dashboard). */
export const listOpenSessions = query({
  args: {},
  handler: async (ctx) => {
    const sessions = await ctx.db.query("tableSessions").collect();
    return sessions.filter((s) => s.status === "open");
  },
});
