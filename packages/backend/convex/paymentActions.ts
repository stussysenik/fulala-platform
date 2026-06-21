/**
 * Payments (actions) — the gateway IO edge. `createCheckout` resolves the active
 * provider (Stripe if env-configured, else the local stub), mints an intent with
 * our `${orderId}:${attempt}` idempotency key, and records it. `parseWebhookEvent`
 * verifies + normalizes a raw callback. Neither throws on a business failure —
 * declines/bad-signatures come back as typed values.
 *
 * Runs in Convex's V8 runtime (the open-source local backend can't host `use
 * node` actions). The local MVP path is always the pure stub; the Stripe module
 * is bundled but only instantiated once STRIPE_* env vars are set — wiring the
 * real gateway is the separate owner-approved phase (ARCHITECTURE §8).
 */
import { v } from "convex/values";
import { action, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { StubProvider } from "./payments/stub";
import { resolveProvider } from "./payments/stripe";
import type { PaymentProvider, WebhookParse } from "./payments/provider";

// CZK is the only currency in scope; its minor unit (haléř) === our Cents.
const CURRENCY = "czk";

/** Stripe if both secrets are set, else the demo stub. */
function activeProvider(): PaymentProvider {
  return resolveProvider() ?? new StubProvider();
}

export const createCheckout = action({
  args: { orderId: v.id("orders") },
  handler: async (ctx, args) => {
    const loaded = await ctx.runQuery(internal.orders.getForPayment, {
      orderId: args.orderId,
    });
    if (!loaded) throw new Error("Order not found");
    const { order, attempt } = loaded;
    if (order.total <= 0) throw new Error("Order has nothing to pay");

    const provider = activeProvider();
    const idempotencyKey = `${order._id}:${attempt}`;
    const res = await provider.createIntent({
      orderId: order._id,
      amount: order.total,
      currency: CURRENCY,
      idempotencyKey,
    });
    const settledNow = res.initialStatus === "settled";

    await ctx.runMutation(internal.payments.recordIntent, {
      orderId: order._id,
      provider: provider.name,
      intentId: res.intentId,
      ...(res.clientSecret ? { clientSecret: res.clientSecret } : {}),
      amount: order.total,
      currency: CURRENCY,
      idempotencyKey,
      settledNow,
    });

    return {
      provider: provider.name,
      status: res.initialStatus,
      clientSecret: res.clientSecret ?? null,
    };
  },
});

export const parseWebhookEvent = internalAction({
  args: {
    provider: v.string(),
    rawBody: v.string(),
    signature: v.union(v.string(), v.null()),
  },
  handler: async (_ctx, args): Promise<WebhookParse> => {
    const provider =
      args.provider === "stripe" ? resolveProvider() : new StubProvider();
    if (!provider) return { kind: "invalid", reason: "stripe is not configured" };
    return provider.parseWebhook(args.rawBody, args.signature);
  },
});
