import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { stageSummary } from "../src/lib/domain/ledger";
import { appendLedgerEvent } from "./orderLedger";
import { requireRole, KITCHEN_PLUS } from "./auth";

/**
 * Live kitchen board feed (Milestone D). Every submitted order, oldest first,
 * with its table + line items + kitchen stage. Completed orders drop off.
 * Source-agnostic: QR, staff, and online orders all land here.
 */
export const listKitchen = query({
  args: {},
  handler: async (ctx) => {
    const submitted = await ctx.db
      .query("customerOrders")
      .withIndex("by_status", (q) => q.eq("status", "submitted"))
      .collect();
    return submitted
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((o) => ({
        _id: o._id,
        tableNumber: o.tableNumber ?? null,
        source: o.source ?? "qr",
        kdsStatus: o.kdsStatus ?? null, // null == new/just-submitted
        // Daily number for the ticket header — formatted client-side per surface.
        dailyNumber: o.dailyNumber ?? null,
        dayKey: o.dayKey ?? null,
        channel: o.channel ?? "main",
        // Per-line note travels to the kitchen alongside name/qty.
        items: o.items.map((i) => ({
          name: i.name,
          quantity: i.quantity,
          note: i.note ?? null,
        })),
        total: o.total,
        createdAt: o.createdAt,
      }));
  },
});

/** Advance a ticket through the kitchen stages. */
export const advance = mutation({
  args: {
    token: v.optional(v.string()),
    orderId: v.id("customerOrders"),
    to: v.union(v.literal("preparing"), v.literal("ready"), v.literal("served")),
  },
  handler: async (ctx, { token, orderId, to }) => {
    await requireRole(ctx, token, KITCHEN_PLUS);
    await ctx.db.patch(orderId, { kdsStatus: to, updatedAt: Date.now() });
    await appendLedgerEvent(ctx, {
      orderId,
      action: "kds_advanced",
      summary: stageSummary(to),
      payload: { to },
    });
  },
});

/** Settle/clear a ticket off the board (given out + paid). */
export const complete = mutation({
  args: { token: v.optional(v.string()), orderId: v.id("customerOrders") },
  handler: async (ctx, { token, orderId }) => {
    await requireRole(ctx, token, KITCHEN_PLUS);
    await ctx.db.patch(orderId, { status: "completed", updatedAt: Date.now() });
    await appendLedgerEvent(ctx, {
      orderId,
      action: "completed",
      summary: "Order completed & settled",
      payload: {},
    });
  },
});
