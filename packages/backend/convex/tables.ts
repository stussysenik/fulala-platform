/**
 * Tables — the floor. CRUD plus the dashboard read. Status is driven by the
 * session lifecycle (scan → occupied, staff-close → cleaning), not patched
 * ad-hoc.
 */
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { tableStatus } from "./validators";

export const list = query({
  args: {},
  handler: async (ctx) => ctx.db.query("tables").collect(),
});

export const create = mutation({
  args: { label: v.string(), capacity: v.number() },
  handler: async (ctx, args) =>
    ctx.db.insert("tables", {
      label: args.label,
      capacity: args.capacity,
      status: "available",
      isActive: true,
    }),
});

export const setStatus = mutation({
  args: { tableId: v.id("tables"), status: tableStatus },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.tableId, { status: args.status });
  },
});
