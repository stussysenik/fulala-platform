/**
 * Tables registry — the fixed set of physical tables a customer can be seated
 * at, each addressable by an opaque QR `token`.
 *
 * Why a token and not the raw number: the token is what the printed QR encodes
 * (`/order?t=<token>`). Decoupling it from the human label means a code can't be
 * guessed from a table number, and a leaked printout can be invalidated by
 * rotating just that table's token — without renumbering the floor.
 */
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

/** Opaque, URL-safe, hard-to-guess table token, e.g. "t_k3f9qz2a". */
function makeToken(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const stamp = Date.now().toString(36).slice(-4);
  return `t_${rand}${stamp}`;
}

// List tables for admin (all) or storefront (active only).
export const listTables = query({
  args: { activeOnly: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const tables = args.activeOnly
      ? await ctx.db
          .query("tables")
          .withIndex("by_active", (q) => q.eq("active", true))
          .collect()
      : await ctx.db.query("tables").collect();

    return tables.sort(
      (a, b) =>
        (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
        a.label.localeCompare(b.label, undefined, { numeric: true }),
    );
  },
});

// Resolve a scanned QR token to its table. Returns null for unknown/disabled
// tables so the order page can show a friendly "ask a staff member" screen.
export const getByToken = query({
  args: { token: v.string() },
  handler: async (ctx, args) => {
    const table = await ctx.db
      .query("tables")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .first();
    if (!table || !table.active) return null;
    return table;
  },
});

export const createTable = mutation({
  args: {
    label: v.string(),
    seats: v.optional(v.number()),
    area: v.optional(v.string()),
    sortOrder: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    return await ctx.db.insert("tables", {
      label: args.label.trim(),
      token: makeToken(),
      seats: args.seats,
      area: args.area,
      active: true,
      sortOrder: args.sortOrder,
      createdAt: now,
    });
  },
});

// Convenience for fast setup: create labels "1".."count" (skipping any label
// that already exists), each with its own token. Returns how many were added.
export const bulkCreate = mutation({
  args: { count: v.number(), startAt: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const start = args.startAt ?? 1;
    const existing = new Set(
      (await ctx.db.query("tables").collect()).map((t) => t.label),
    );
    let added = 0;
    for (let i = 0; i < args.count; i++) {
      const label = String(start + i);
      if (existing.has(label)) continue;
      await ctx.db.insert("tables", {
        label,
        token: makeToken(),
        active: true,
        sortOrder: start + i,
        createdAt: Date.now(),
      });
      added++;
    }
    return added;
  },
});

export const updateTable = mutation({
  args: {
    id: v.id("tables"),
    label: v.optional(v.string()),
    seats: v.optional(v.number()),
    area: v.optional(v.string()),
    sortOrder: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { id, ...rest } = args;
    const patch: Record<string, unknown> = { updatedAt: Date.now() };
    if (rest.label !== undefined) patch.label = rest.label.trim();
    if (rest.seats !== undefined) patch.seats = rest.seats;
    if (rest.area !== undefined) patch.area = rest.area;
    if (rest.sortOrder !== undefined) patch.sortOrder = rest.sortOrder;
    await ctx.db.patch(id, patch);
  },
});

export const setActive = mutation({
  args: { id: v.id("tables"), active: v.boolean() },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, { active: args.active, updatedAt: Date.now() });
  },
});

// Invalidate a leaked printout: the old QR stops resolving immediately.
export const rotateToken = mutation({
  args: { id: v.id("tables") },
  handler: async (ctx, args) => {
    const token = makeToken();
    await ctx.db.patch(args.id, { token, updatedAt: Date.now() });
    return token;
  },
});

export const deleteTable = mutation({
  args: { id: v.id("tables") },
  handler: async (ctx, args) => {
    await ctx.db.delete(args.id);
  },
});
