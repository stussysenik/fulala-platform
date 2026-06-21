/**
 * Payments (V8 side) — the DB writes that record an intent, apply a gateway
 * outcome idempotently, and record pay-at-counter. Money truth is never
 * optimistic: an order's `paymentStatus` only moves to settled here, driven by
 * the gateway (via the webhook) or an explicit staff action — never by the
 * client. The IO that talks to Stripe lives in `paymentsNode.ts`.
 */
import { v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";

export const getForOrder = query({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) =>
    ctx.db
      .query("payments")
      .withIndex("by_order", (q) => q.eq("orderId", args.orderId))
      .collect(),
});

/** Record a freshly-created gateway intent and reflect it on the order. */
export const recordIntent = internalMutation({
  args: {
    orderId: v.id("orders"),
    provider: v.string(),
    intentId: v.optional(v.string()),
    clientSecret: v.optional(v.string()),
    amount: v.number(),
    currency: v.string(),
    idempotencyKey: v.string(),
    settledNow: v.boolean(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const status = args.settledNow ? "settled" : "authorizing";
    const paymentId = await ctx.db.insert("payments", {
      orderId: args.orderId,
      provider: args.provider,
      status,
      amount: args.amount,
      currency: args.currency,
      ...(args.intentId ? { intentId: args.intentId } : {}),
      ...(args.clientSecret ? { clientSecret: args.clientSecret } : {}),
      idempotencyKey: args.idempotencyKey,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(args.orderId, {
      paymentStatus: status,
      ...(args.settledNow ? { settlementMethod: "online" as const } : {}),
    });
    return paymentId;
  },
});

/**
 * Apply a verified webhook outcome. Idempotent: a duplicate `(provider,eventId)`
 * no-ops, so a retried or double-delivered callback can't double-apply. Runs in
 * one transaction, so concurrent duplicates can't both pass the dedupe check.
 */
export const applyOutcome = internalMutation({
  args: {
    provider: v.string(),
    eventId: v.string(),
    intentId: v.string(),
    outcome: v.union(v.literal("captured"), v.literal("failed")),
    rank: v.number(),
  },
  handler: async (ctx, args) => {
    const seen = await ctx.db
      .query("webhookEvents")
      .withIndex("by_event", (q) =>
        q.eq("provider", args.provider).eq("eventId", args.eventId),
      )
      .unique();
    if (seen) return { duplicate: true };

    await ctx.db.insert("webhookEvents", {
      provider: args.provider,
      eventId: args.eventId,
      rank: args.rank,
      processedAt: Date.now(),
    });

    const payment = await ctx.db
      .query("payments")
      .withIndex("by_intent", (q) =>
        q.eq("provider", args.provider).eq("intentId", args.intentId),
      )
      .unique();
    if (!payment) return { duplicate: false, matched: false };

    const now = Date.now();
    if (args.outcome === "captured") {
      await ctx.db.patch(payment._id, { status: "settled", updatedAt: now });
      await ctx.db.patch(payment.orderId, {
        paymentStatus: "settled",
        settlementMethod: "online",
      });
    } else {
      await ctx.db.patch(payment._id, { status: "failed", updatedAt: now });
      await ctx.db.patch(payment.orderId, { paymentStatus: "failed" });
    }
    return { duplicate: false, matched: true };
  },
});

/** Staff records cash/card-at-counter — settles the order off-gateway. */
export const markPaidAtCounter = mutation({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const order = await ctx.db.get(args.orderId);
    if (!order) throw new Error("Order not found");
    const now = Date.now();
    await ctx.db.insert("payments", {
      orderId: order._id,
      provider: "counter",
      status: "settled",
      amount: order.total,
      currency: "czk",
      idempotencyKey: `${order._id}:counter`,
      createdAt: now,
      updatedAt: now,
    });
    await ctx.db.patch(order._id, {
      paymentStatus: "settled",
      settlementMethod: "counter",
    });
  },
});
