/**
 * Orders — the authoritative lifecycle. Clients are optimistic; this module is
 * the truth: it re-reads the current status from the DB, runs the domain's
 * {@link assertTransition} (legality + completion-payment guard) under a
 * `stateVersion` optimistic-concurrency token, and recomputes ALL money from the
 * menu. A client can never quote a total or drive a transition the server then
 * disputes.
 */
import { v } from "convex/values";
import {
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { fulfillment, orderSource, orderStatus } from "./validators";
import {
  assertTransition,
  isOpenStatus,
  isSettled,
  type OrderStatus,
} from "@fulala/domain";
import {
  bumpDailyStats,
  getVat,
  nextOrderNumber,
  priceItem,
  recomputeOrder,
  repriceLine,
  todayKey,
} from "./helpers";

const selectionArg = v.array(
  v.object({ groupKey: v.string(), value: v.string() }),
);

/** Load an order with its line items, sorted — the cart / KDS card shape. */
async function withItems(ctx: { db: any }, order: Doc<"orders">) {
  const items = await ctx.db
    .query("orderItems")
    .withIndex("by_order", (q: any) => q.eq("orderId", order._id))
    .collect();
  return { ...order, items };
}

// ---- Reads ------------------------------------------------------------------

/** The open draft cart for a table session (or null). */
export const getCart = query({
  args: { sessionId: v.id("tableSessions") },
  handler: async (ctx, args) => {
    const draft = await ctx.db
      .query("orders")
      .withIndex("by_session", (q) =>
        q.eq("sessionId", args.sessionId).eq("status", "draft"),
      )
      .first();
    return draft ? withItems(ctx, draft) : null;
  },
});

export const getById = query({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    return order ? withItems(ctx, order) : null;
  },
});

/** PII-free status for the guest's "where's my order" view. */
export const getPublicStatus = query({
  args: { orderNumber: v.string() },
  handler: async (ctx, args) => {
    const order = await ctx.db
      .query("orders")
      .withIndex("by_order_number", (q) => q.eq("orderNumber", args.orderNumber))
      .first();
    if (!order) return null;
    return {
      orderNumber: order.orderNumber,
      status: order.status,
      paymentStatus: order.paymentStatus,
      total: order.total,
      fulfillment: order.fulfillment,
    };
  },
});

/** Every still-live order for the kitchen board — one range scan on `by_active`. */
export const liveBoard = query({
  args: {},
  handler: async (ctx) => {
    const open = await ctx.db
      .query("orders")
      .withIndex("by_active", (q) => q.eq("isOpen", true))
      .collect();
    return Promise.all(open.map((o) => withItems(ctx, o)));
  },
});

/** Internal: the order shape the payment action needs (amount + attempt count). */
export const getForPayment = internalQuery({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order) return null;
    const payments = await ctx.db
      .query("payments")
      .withIndex("by_order", (q) => q.eq("orderId", order._id))
      .collect();
    return { order, attempt: payments.length };
  },
});

// ---- Writes -----------------------------------------------------------------

/** Open a new draft cart. Money starts at zero; lines fill it in. */
export const createDraft = mutation({
  args: {
    source: orderSource,
    fulfillment,
    tableId: v.optional(v.id("tables")),
    sessionId: v.optional(v.id("tableSessions")),
    customerName: v.optional(v.string()),
    customerContact: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const dayKey = todayKey();
    const vat = await getVat(ctx);
    const orderNumber = await nextOrderNumber(ctx, dayKey);
    return ctx.db.insert("orders", {
      orderNumber,
      source: args.source,
      fulfillment: args.fulfillment,
      status: "draft",
      ...(args.tableId ? { tableId: args.tableId } : {}),
      ...(args.sessionId ? { sessionId: args.sessionId } : {}),
      ...(args.customerName ? { customerName: args.customerName } : {}),
      ...(args.customerContact ? { customerContact: args.customerContact } : {}),
      subtotal: 0,
      tax: 0,
      total: 0,
      vatSnapshot: { rateBps: vat.rateBps, mode: vat.mode },
      paymentStatus: "unpaid",
      isOpen: false,
      stateVersion: 0,
      dayKey,
    });
  },
});

/** Add a line to a draft cart, priced server-authoritatively from the menu. */
export const addItem = mutation({
  args: {
    orderId: v.id("orders"),
    menuItemId: v.id("menuItems"),
    quantity: v.number(),
    tierLabel: v.optional(v.string()),
    selections: v.optional(selectionArg),
  },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new Error("Order not found");
    if (order.status !== "draft") throw new Error("Can only edit a draft cart");
    if (args.quantity < 1) throw new Error("Quantity must be >= 1");

    const menuItem = await ctx.db.get(args.menuItemId);
    if (!menuItem) throw new Error("Menu item not found");
    if (!menuItem.isAvailable) throw new Error("Item is unavailable");

    const vat = await getVat(ctx);
    const priced = priceItem(menuItem, args.quantity, vat, {
      ...(args.tierLabel !== undefined ? { tierLabel: args.tierLabel } : {}),
      ...(args.selections ? { selections: args.selections } : {}),
    });

    const existing = await ctx.db
      .query("orderItems")
      .withIndex("by_order", (q) => q.eq("orderId", order._id))
      .collect();

    const lineId = await ctx.db.insert("orderItems", {
      orderId: order._id,
      menuItemId: menuItem._id,
      name: menuItem.name.cs,
      unitPrice: priced.unitPrice,
      quantity: args.quantity,
      ...(priced.selections.length ? { selections: priced.selections } : {}),
      vatRateBps: priced.vatRateBps,
      lineSubtotal: priced.lineSubtotal,
      lineTax: priced.lineTax,
      lineTotal: priced.lineTotal,
      sortOrder: existing.length,
    });
    await recomputeOrder(ctx, order._id);
    return lineId;
  },
});

/** Change a line's quantity, or remove it (quantity 0). Reprices the order. */
export const setLineQuantity = mutation({
  args: { orderItemId: v.id("orderItems"), quantity: v.number() },
  handler: async (ctx, args) => {
    const line = await ctx.db.get(args.orderItemId);
    if (!line) throw new Error("Line not found");
    const order = await ctx.db.get(line.orderId);
    if (!order) throw new Error("Order not found");
    if (order.status !== "draft") throw new Error("Can only edit a draft cart");

    if (args.quantity <= 0) {
      await ctx.db.delete(line._id);
    } else {
      const totals = repriceLine(line, args.quantity, order.vatSnapshot.mode);
      await ctx.db.patch(line._id, { quantity: args.quantity, ...totals });
    }
    await recomputeOrder(ctx, line.orderId);
  },
});

/** Send the cart to the kitchen: draft → submitted, now live on the board. */
export const submit = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new Error("Order not found");
    const items = await ctx.db
      .query("orderItems")
      .withIndex("by_order", (q) => q.eq("orderId", order._id))
      .collect();
    if (items.length === 0) throw new Error("Cannot submit an empty order");

    assertTransition(order.status as OrderStatus, "submitted");
    await ctx.db.patch(order._id, {
      status: "submitted",
      isOpen: true,
      stateVersion: order.stateVersion + 1,
      submittedAt: Date.now(),
    });
    await bumpDailyStats(ctx, order.dayKey, { orders: 1 });
    return order.orderNumber;
  },
});

/**
 * Advance an order one legal step. `expectedVersion` is the optimistic-
 * concurrency token: if another writer moved first the loser gets `STALE` and
 * must re-read. Completion is guarded on payment settlement by the domain.
 */
export const advanceStatus = mutation({
  args: {
    orderId: v.id("orders"),
    to: orderStatus,
    expectedVersion: v.number(),
  },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new Error("Order not found");
    if (order.stateVersion !== args.expectedVersion) {
      throw new Error(
        `STALE: order is at version ${order.stateVersion}, you sent ${args.expectedVersion}`,
      );
    }

    const to = args.to as OrderStatus;
    assertTransition(order.status as OrderStatus, to, {
      paymentSettled: isSettled(order.paymentStatus),
    });

    const patch: Partial<Doc<"orders">> = {
      status: to,
      isOpen: isOpenStatus(to),
      stateVersion: order.stateVersion + 1,
    };
    if (to === "completed") patch.completedAt = Date.now();
    await ctx.db.patch(order._id, patch);

    if (to === "completed") {
      await bumpDailyStats(ctx, order.dayKey, {
        gross: order.total,
        tax: order.tax,
      });
    }
    return order.stateVersion + 1;
  },
});
