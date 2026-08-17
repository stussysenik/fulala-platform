import { query, mutation, internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";

// A presence row is "alive" if it reported a heartbeat within this window.
const ALIVE_MS = 30_000;
// Stale rows are eligible for cleanup after this much silence.
const STALE_MS = 5 * 60_000;

/**
 * Upsert a heartbeat for the calling client. Called every ~10s from any
 * active page. Convex's automatic arg validation runs on every call, so the
 * sessionId is always a string. The row is patched in place (lastSeenAt) if
 * it already exists for this session, otherwise inserted.
 */
export const heartbeat = mutation({
  args: {
    sessionId: v.string(),
    kind: v.union(v.literal("guest"), v.literal("admin")),
    tableId: v.optional(v.id("tables")),
    tableLabel: v.optional(v.string()),
    path: v.string(),
    userAgent: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = await ctx.db
      .query("presence")
      .withIndex("by_session", (q) => q.eq("sessionId", args.sessionId))
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, {
        lastSeenAt: now,
        path: args.path,
        ...(args.tableId ? { tableId: args.tableId } : {}),
        ...(args.tableLabel ? { tableLabel: args.tableLabel } : {}),
      });
      return existing._id;
    }
    const id = await ctx.db.insert("presence", {
      sessionId: args.sessionId,
      kind: args.kind,
      tableId: args.tableId,
      tableLabel: args.tableLabel,
      path: args.path,
      lastSeenAt: now,
      startedAt: now,
      userAgent: args.userAgent,
    });
    return id;
  },
});

/**
 * List everyone currently alive (heartbeat within ALIVE_MS). Used by the admin
 * dashboard "who's browsing" feed. Returns the newest-first list with a
 * computed `idleMs` for display.
 */
export const listActive = query({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - ALIVE_MS;
    const rows = await ctx.db
      .query("presence")
      .withIndex("by_last_seen", (q) => q.gte("lastSeenAt", cutoff))
      .collect();
    return rows
      .map((r) => ({
        ...r,
        idleMs: Date.now() - r.lastSeenAt,
      }))
      .sort((a, b) => b.lastSeenAt - a.lastSeenAt);
  },
});

/** Count of active presence rows by kind — for the dashboard headline. */
export const countActive = query({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - ALIVE_MS;
    const rows = await ctx.db
      .query("presence")
      .withIndex("by_last_seen", (q) => q.gte("lastSeenAt", cutoff))
      .collect();
    return {
      total: rows.length,
      guests: rows.filter((r) => r.kind === "guest").length,
      admins: rows.filter((r) => r.kind === "admin").length,
    };
  },
});

/** Remove presence rows that have gone silent — the janitor. */
export const cleanup = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - STALE_MS;
    const stale = await ctx.db
      .query("presence")
      .withIndex("by_last_seen", (q) => q.lt("lastSeenAt", cutoff))
      .collect();
    for (const row of stale) {
      await ctx.db.delete(row._id);
    }
    return stale.length;
  },
});

/** Schedule the next cleanup run. */
export const scheduleCleanup = mutation({
  args: {},
  handler: async (ctx) => {
    await ctx.scheduler.runAfter(60_000, internal.presence.cleanup, {});
  },
});
