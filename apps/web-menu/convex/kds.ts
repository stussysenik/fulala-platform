import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { stageSummary } from "../src/lib/domain/ledger";
import {
  assertTransition,
  projectStatus,
} from "../src/lib/domain/orderStateMachine";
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
        // Payment state for the ticket badge + staff settle/refund actions.
        paymentStatus: o.paymentStatus ?? "unpaid",
        paymentMethod: o.paymentMethod ?? null,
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
    const order = await ctx.db.get(orderId);
    if (!order) throw new Error("Order not found");
    // Enforce the kitchen progression: new→preparing→ready→served, no skips or
    // backward moves. The `to` value is also a flat status name, so it maps
    // straight onto the state machine.
    assertTransition(projectStatus(order.status, order.kdsStatus), to);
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
    const order = await ctx.db.get(orderId);
    if (!order) throw new Error("Order not found");
    // Only a served ticket can be completed off the board (matches the board UI,
    // where Complete lives in the served column).
    assertTransition(projectStatus(order.status, order.kdsStatus), "completed");
    await ctx.db.patch(orderId, { status: "completed", updatedAt: Date.now() });
    await appendLedgerEvent(ctx, {
      orderId,
      action: "completed",
      summary: "Order completed & settled",
      payload: {},
    });
  },
});
