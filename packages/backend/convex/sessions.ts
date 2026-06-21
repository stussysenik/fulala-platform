/**
 * Table sessions — the dashboard read of who's seated, and the staff close that
 * ends a session. Closing is the ONLY thing that marks a table for cleaning
 * (architecture §3): the table stays `occupied` while guests order, and flips to
 * `cleaning` when staff close the bill — not on a premature first-scan patch.
 */
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { canSessionTransition, isSessionActive, type SessionStatus } from "@fulala/domain";

export const listActive = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("tableSessions").collect();
    return all.filter((s) => isSessionActive(s.status as SessionStatus));
  },
});

export const close = mutation({
  args: { sessionId: v.id("tableSessions") },
  handler: async (ctx, args) => {
    const session = await ctx.db.get(args.sessionId);
    if (!session) throw new Error("Session not found");
    if (!canSessionTransition(session.status as SessionStatus, "closed")) {
      throw new Error(`Cannot close a ${session.status} session`);
    }
    await ctx.db.patch(session._id, { status: "closed", closedAt: Date.now() });
    await ctx.db.patch(session.tableId, { status: "cleaning" });
  },
});
