/**
 * QR codes — provision, bind to a table, rotate, deactivate; and the scan edge
 * that opens a table-scoped session. `openSessionFromScan` is idempotent per
 * active table session (fixes F5: the old code bumped a scan count on every
 * component mount); a second device scanning the same live table joins the
 * existing shared bill instead of starting a new one.
 */
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { isSessionActive, type SessionStatus } from "@fulala/domain";

function newCode(): string {
  // Short URL-safe public token. Not a secret — rotation, not entropy, is the
  // control — but random enough not to be guessable/enumerable at a glance.
  const rand = Math.random().toString(36).slice(2, 10);
  return `t_${rand}`;
}

export const getByCode = query({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const qr = await ctx.db
      .query("qrCodes")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .unique();
    if (!qr || !qr.isActive) return null;
    const table = qr.tableId ? await ctx.db.get(qr.tableId) : null;
    return { qr, table };
  },
});

export const listLive = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("qrCodes").collect();
    return all.filter((q) => q.isActive);
  },
});

export const generate = mutation({
  args: { tableId: v.optional(v.id("tables")) },
  handler: async (ctx, args) => {
    const qrId = await ctx.db.insert("qrCodes", {
      code: newCode(),
      ...(args.tableId ? { tableId: args.tableId } : {}),
      isActive: true,
      scansCount: 0,
      createdAt: Date.now(),
    });
    if (args.tableId) await ctx.db.patch(args.tableId, { qrCodeId: qrId });
    return qrId;
  },
});

export const bind = mutation({
  args: { qrCodeId: v.id("qrCodes"), tableId: v.id("tables") },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.qrCodeId, { tableId: args.tableId });
    await ctx.db.patch(args.tableId, { qrCodeId: args.qrCodeId });
  },
});

/** Mint a fresh code on the same row — the old printed code stops working. */
export const rotate = mutation({
  args: { qrCodeId: v.id("qrCodes") },
  handler: async (ctx, args) => {
    const code = newCode();
    await ctx.db.patch(args.qrCodeId, { code, rotatedAt: Date.now() });
    return code;
  },
});

export const deactivate = mutation({
  args: { qrCodeId: v.id("qrCodes") },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.qrCodeId, { isActive: false });
  },
});

/**
 * Scan → session. Reuses the table's open session if one exists (multi-device
 * shared bill), else opens one and counts the scan exactly once.
 */
export const openSessionFromScan = mutation({
  args: { code: v.string(), guestToken: v.string() },
  handler: async (ctx, args) => {
    const qr = await ctx.db
      .query("qrCodes")
      .withIndex("by_code", (q) => q.eq("code", args.code))
      .unique();
    if (!qr || !qr.isActive) throw new Error("Unknown or inactive QR code");
    if (!qr.tableId) throw new Error("QR code is not bound to a table");
    const tableId = qr.tableId;

    const sessions = await ctx.db
      .query("tableSessions")
      .withIndex("by_table_open", (q) => q.eq("tableId", tableId))
      .collect();
    const active = sessions.find((s) => isSessionActive(s.status as SessionStatus));

    if (active) {
      const patch: { lastActivityAt: number; guestTokens?: string[] } = {
        lastActivityAt: Date.now(),
      };
      if (!active.guestTokens.includes(args.guestToken)) {
        patch.guestTokens = [...active.guestTokens, args.guestToken];
      }
      await ctx.db.patch(active._id, patch);
      return { sessionId: active._id, tableId };
    }

    const now = Date.now();
    const sessionId = await ctx.db.insert("tableSessions", {
      tableId,
      status: "scanned",
      guestTokens: [args.guestToken],
      openedAt: now,
      lastActivityAt: now,
    });
    await ctx.db.patch(qr._id, { scansCount: qr.scansCount + 1 });
    await ctx.db.insert("qrScans", { qrCodeId: qr._id, sessionId, scannedAt: now });
    await ctx.db.patch(tableId, { status: "occupied" });
    return { sessionId, tableId };
  },
});
