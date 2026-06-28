"use node";

import { action } from "./_generated/server";
import { v } from "convex/values";
import Stripe from "stripe";
import { api, internal } from "./_generated/api";

/**
 * Create (or reuse) a Stripe PaymentIntent for an order — the server half of
 * pay-at-table. Runs in Convex's Node runtime so it can use the Stripe SDK.
 * Reads STRIPE_SECRET_KEY from the deployment env (set it via
 * `npx convex env set STRIPE_SECRET_KEY sk_test_…`). The amount is derived
 * server-side from the stored order total — the client never names the price.
 *
 * Returns only the client_secret; the publishable key lives in the frontend
 * env. Actual settlement happens in the verified webhook, not here.
 */
export const createPaymentIntent = action({
  args: { orderId: v.id("customerOrders") },
  handler: async (ctx, { orderId }): Promise<{ clientSecret: string }> => {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    if (!secretKey) throw new Error("STRIPE_SECRET_KEY is not configured");

    const order = await ctx.runQuery(api.orders.getOrderById, { orderId });
    if (!order) throw new Error("Order not found");
    if (order.paymentStatus === "paid") throw new Error("Order is already paid");
    if (order.total <= 0) throw new Error("Order has no payable total");

    const stripe = new Stripe(secretKey);
    // CZK minor unit is haléř (×100). Idempotency-keyed on the order so retries
    // don't create duplicate intents.
    const intent = await stripe.paymentIntents.create(
      {
        amount: Math.round(order.total * 100),
        currency: "czk",
        metadata: { orderId },
        automatic_payment_methods: { enabled: true },
      },
      { idempotencyKey: `order_${orderId}` },
    );

    if (!intent.client_secret) throw new Error("Stripe returned no client_secret");

    await ctx.runMutation(internal.paymentState.markProcessing, {
      orderId,
      paymentIntentId: intent.id,
    });

    return { clientSecret: intent.client_secret };
  },
});
