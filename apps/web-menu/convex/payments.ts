import { action } from "./_generated/server";
import { v } from "convex/values";
import Stripe from "stripe";
import { api, internal } from "./_generated/api";

// Manager tier, inlined: this is a `"use node"` action and importing ./auth
// (which registers queries/mutations) would pull them into the Node bundle.
// Canonical source is `MANAGER_PLUS` in convex/auth.ts — keep in sync.
const MANAGER_ROLES = ["owner", "manager"];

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

    const stripe = new Stripe(secretKey, {
      httpClient: Stripe.createFetchHttpClient(),
    });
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

/**
 * Refund a paid order — manager/owner only. The single trusted refund path:
 * for a card order it issues the Stripe refund (idempotency-keyed so a retry
 * never double-refunds), for a cash order it just records the hand-back. Either
 * way settlement is finalized by the idempotent internal `markRefunded`, so
 * "refunded" is server-owned and never client-trusted. Authorization runs in a
 * query (an action has no `ctx.db`) before any money moves.
 */
export const refundOrder = action({
  args: {
    token: v.optional(v.string()),
    orderId: v.id("customerOrders"),
    reason: v.string(),
  },
  handler: async (ctx, { token, orderId, reason }): Promise<{ refunded: boolean }> => {
    const trimmed = reason.trim();
    if (!trimmed) throw new Error("A refund reason is required");

    const user = await ctx.runQuery(api.auth.getCurrentUser, { token: token ?? "" });
    if (!user || !MANAGER_ROLES.includes(user.role)) {
      throw new Error("Forbidden — refunds require role: owner or manager");
    }

    const order = await ctx.runQuery(api.orders.getOrderById, { orderId });
    if (!order) throw new Error("Order not found");
    if (order.paymentStatus === "refunded") return { refunded: true }; // idempotent
    if (order.paymentStatus !== "paid") {
      throw new Error("Only a paid order can be refunded");
    }

    const amount = order.amountPaid ?? Math.round(order.total * 100);
    let refundId: string | undefined;

    // Card orders carry a PaymentIntent → refund through Stripe. Cash orders
    // (no intent) are refunded out of the till; we only record it.
    if (order.paymentIntentId) {
      const secretKey = process.env.STRIPE_SECRET_KEY;
      if (!secretKey) throw new Error("STRIPE_SECRET_KEY is not configured");
      const stripe = new Stripe(secretKey, {
      httpClient: Stripe.createFetchHttpClient(),
    });
      const refund = await stripe.refunds.create(
        { payment_intent: order.paymentIntentId },
        { idempotencyKey: `refund_${orderId}` },
      );
      refundId = refund.id;
    }

    await ctx.runMutation(internal.paymentState.markRefunded, {
      orderId,
      amount,
      reason: trimmed,
      refundId,
    });

    return { refunded: true };
  },
});
