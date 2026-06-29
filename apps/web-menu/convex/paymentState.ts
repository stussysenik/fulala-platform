import { internalMutation, mutation } from "./_generated/server";
import { v } from "convex/values";
import { paidSummary, refundedSummary } from "../src/lib/domain/ledger";
import { appendLedgerEvent } from "./orderLedger";
import { requireRole, MANAGER_PLUS } from "./auth";

/**
 * Payment state transitions. The Stripe paths (`markProcessing`, `markPaid`)
 * and the refund settlement (`markRefunded`) are INTERNAL — only the Stripe
 * action and the signature-verified webhook may call them, never the client.
 * The webhook is the single source of truth for card "paid"; `markRefunded` is
 * the single source of truth for "refunded". The one exception is
 * `markCashPaid`: a manager+ guarded mutation for the pay-at-counter path,
 * which has no PaymentIntent to verify.
 */

/** Mark an order as having an in-flight PaymentIntent (client is paying). */
export const markProcessing = internalMutation({
  args: { orderId: v.id("customerOrders"), paymentIntentId: v.string() },
  handler: async (ctx, { orderId, paymentIntentId }) => {
    const order = await ctx.db.get(orderId);
    if (!order) throw new Error("Order not found");
    // Never downgrade an already-paid order.
    if (order.paymentStatus === "paid") return;
    await ctx.db.patch(orderId, {
      paymentStatus: "processing",
      paymentIntentId,
      updatedAt: Date.now(),
    });
  },
});

/**
 * Settle an order as paid — called only from the signature-verified Stripe
 * webhook. Idempotent: a re-delivered `payment_intent.succeeded` is a no-op, so
 * the ledger never gets a duplicate "paid" event.
 */
export const markPaid = internalMutation({
  args: {
    orderId: v.id("customerOrders"),
    paymentIntentId: v.string(),
    amount: v.number(), // minor units (haléř) from Stripe
  },
  handler: async (ctx, { orderId, paymentIntentId, amount }) => {
    const order = await ctx.db.get(orderId);
    if (!order) throw new Error("Order not found");
    if (order.paymentStatus === "paid") return; // already settled — idempotent

    const now = Date.now();
    await ctx.db.patch(orderId, {
      paymentStatus: "paid",
      paymentMethod: "card",
      paymentIntentId,
      amountPaid: amount,
      paidAt: now,
      updatedAt: now,
    });
    await appendLedgerEvent(ctx, {
      orderId,
      action: "paid",
      summary: paidSummary(Math.round(amount / 100), "card"),
      payload: { paymentIntentId, amount, method: "card" },
    });
  },
});

/**
 * Pay-at-counter settlement — the cash path. A manager/owner marks an order
 * paid with no Stripe PaymentIntent; the amount is the stored order total
 * (server-derived, never client-named). Idempotent: re-settling an already-paid
 * order is a no-op, so the ledger never doubles up. A refunded order can't be
 * re-settled.
 */
export const markCashPaid = mutation({
  args: { token: v.optional(v.string()), orderId: v.id("customerOrders") },
  handler: async (ctx, { token, orderId }) => {
    await requireRole(ctx, token, MANAGER_PLUS);
    const order = await ctx.db.get(orderId);
    if (!order) throw new Error("Order not found");
    if (order.paymentStatus === "paid") return; // already settled — idempotent
    if (order.paymentStatus === "refunded")
      throw new Error("Order was refunded — cannot mark paid");

    const now = Date.now();
    const amount = Math.round(order.total * 100); // minor units, parity with card
    await ctx.db.patch(orderId, {
      paymentStatus: "paid",
      paymentMethod: "cash",
      payContext: "counter",
      amountPaid: amount,
      paidAt: now,
      updatedAt: now,
    });
    await appendLedgerEvent(ctx, {
      orderId,
      action: "paid",
      summary: paidSummary(Math.round(order.total), "cash"),
      payload: { method: "cash", amount },
    });
  },
});

/**
 * Settle an order as refunded — called only from the `refundOrder` action,
 * after the Stripe refund (card) or the cash hand-back is decided. Idempotent:
 * a second refund attempt on an already-refunded order is a no-op, so the
 * ledger never gets a duplicate "refunded" event. This is the single source of
 * truth for "refunded", mirroring webhook→`markPaid`.
 */
export const markRefunded = internalMutation({
  args: {
    orderId: v.id("customerOrders"),
    amount: v.number(), // minor units refunded
    reason: v.string(),
    refundId: v.optional(v.string()), // Stripe refund id (absent for cash)
  },
  handler: async (ctx, { orderId, amount, reason, refundId }) => {
    const order = await ctx.db.get(orderId);
    if (!order) throw new Error("Order not found");
    if (order.paymentStatus === "refunded") return; // already refunded — idempotent

    const now = Date.now();
    await ctx.db.patch(orderId, {
      paymentStatus: "refunded",
      refundedAt: now,
      updatedAt: now,
    });
    await appendLedgerEvent(ctx, {
      orderId,
      action: "refunded",
      summary: refundedSummary(Math.round(amount / 100), reason),
      payload: { amount, reason, refundId: refundId ?? null },
    });
  },
});
