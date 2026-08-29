import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { stageSummary } from "../src/lib/domain/ledger";
import {
  assertTransitionForType,
  projectStatus,
} from "../src/lib/domain/orderStateMachine";
import { kitchenHoldState, heldForPayment } from "../src/lib/domain/orderType";
import { appendLedgerEvent } from "./orderLedger";
import { requireRole, KITCHEN_PLUS } from "./auth";
import { paymentStatusOf } from "./lib/payments";
import { prepLeadMinutes } from "./settings";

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
    const now = Date.now();
    const leadMinutes = await prepLeadMinutes(ctx);
    // Payment state for the ticket badge + staff settle/refund actions, folded
    // from the settlement rows so the badge cannot lie about money — and read
    // BEFORE the filter, because for a prepaid type it decides visibility.
    const priced = await Promise.all(
      submitted.map(async (o) => ({ o, paymentStatus: await paymentStatusOf(ctx, o) })),
    );
    const visible = priced
      // Pay before prepare: an unpaid preorder/delivery/retail order never
      // reaches the kitchen, at any lead time. Dine-in is exempt.
      .filter(({ o, paymentStatus }) => !heldForPayment(o.orderType ?? "dine_in", paymentStatus))
      // A preorder due tonight must not sit on the board all day — it enters
      // the queue `leadMinutes` before it is due and not a minute earlier.
      // Orders predating the spine have no dueAt and behave as due-now.
      .filter(({ o }) => kitchenHoldState(o.dueAt ?? o.createdAt, now, leadMinutes) !== "held")
      // The board sorts by WHEN IT MUST BE READY, not when it was typed in.
      // That single change is what makes a mixed board correct (CANON law 7).
      .sort((a, b) => (a.o.dueAt ?? a.o.createdAt) - (b.o.dueAt ?? b.o.createdAt));
    return visible.map(({ o, paymentStatus }) => ({
        _id: o._id,
        tableNumber: o.tableNumber ?? null,
        source: o.source ?? "qr",
        orderType: o.orderType ?? "dine_in",
        fulfilment: o.fulfilment ?? "eat_in",
        dueAt: o.dueAt ?? o.createdAt,
        holdState: kitchenHoldState(o.dueAt ?? o.createdAt, now, leadMinutes),
        kdsStatus: o.kdsStatus ?? null, // null == new/just-submitted
        paymentStatus,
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
    const orderType = order.orderType ?? "dine_in";
    // Pay before prepare. Only the exit from `submitted` is gated: once the
    // kitchen has started, a later refund is a manager problem, not a reason
    // to freeze a half-cooked ticket mid-pass.
    if (projectStatus(order.status, order.kdsStatus) === "submitted") {
      const paymentStatus = await paymentStatusOf(ctx, order);
      if (heldForPayment(orderType, paymentStatus)) {
        throw new Error(
          `A ${orderType} order must be paid before it is prepared (payment is ${paymentStatus})`,
        );
      }
    }
    // Enforce the kitchen progression: new→preparing→ready→served, no skips or
    // backward moves. The `to` value is also a flat status name, so it maps
    // straight onto the state machine. Per-type: a retail pick ticket has no
    // `preparing` stage and goes submitted→ready in one move.
    assertTransitionForType(
      orderType,
      projectStatus(order.status, order.kdsStatus),
      to
    );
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
    // where Complete lives in the served column) — through the per-type gate, so
    // a type that ever skips `served` is refused here and not just on the board.
    assertTransitionForType(
      order.orderType ?? "dine_in",
      projectStatus(order.status, order.kdsStatus),
      "completed"
    );
    await ctx.db.patch(orderId, { status: "completed", updatedAt: Date.now() });
    await appendLedgerEvent(ctx, {
      orderId,
      action: "completed",
      summary: "Order completed & settled",
      payload: {},
    });
  },
});
