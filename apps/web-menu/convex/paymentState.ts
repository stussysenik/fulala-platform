import { internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { paidSummary } from "../src/lib/domain/ledger";
import { appendLedgerEvent } from "./orderLedger";

/**
 * Payment state transitions for pay-at-table. These are INTERNAL — only the
 * Stripe action (createPaymentIntent) and the verified webhook may call them,
 * never the client. The webhook is the single source of truth for "paid".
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
      paymentIntentId,
      amountPaid: amount,
      paidAt: now,
      updatedAt: now,
    });
    await appendLedgerEvent(ctx, {
      orderId,
      action: "paid",
      summary: paidSummary(Math.round(amount / 100)),
      payload: { paymentIntentId, amount },
    });
  },
});
