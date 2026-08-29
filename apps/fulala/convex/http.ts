import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import Stripe from "stripe";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";

const http = httpRouter();

/**
 * Stripe webhook — the SINGLE source of truth for "paid". Verifies the
 * signature against STRIPE_WEBHOOK_SECRET (so a forged POST can't mark an order
 * paid), then settles the order via an internal mutation. Runs in Convex's
 * default runtime, so the Stripe SDK uses the fetch HTTP client and the
 * SubtleCrypto provider (async signature verification) instead of Node crypto.
 *
 * Point a Stripe webhook endpoint at:  <CONVEX_SITE_URL>/stripe/webhook
 * (CONVEX_SITE_URL is the .convex.site origin, NOT .convex.cloud.)
 */
http.route({
  path: "/stripe/webhook",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const secretKey = process.env.STRIPE_SECRET_KEY;
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    const signature = request.headers.get("stripe-signature");
    if (!secretKey || !webhookSecret || !signature) {
      return new Response("Stripe webhook not configured", { status: 400 });
    }

    const stripe = new Stripe(secretKey, {
      httpClient: Stripe.createFetchHttpClient(),
    });
    const body = await request.text();

    let event: Stripe.Event;
    try {
      event = await stripe.webhooks.constructEventAsync(
        body,
        signature,
        webhookSecret,
        undefined,
        Stripe.createSubtleCryptoProvider(),
      );
    } catch (err) {
      return new Response(`Webhook signature failed: ${(err as Error).message}`, {
        status: 400,
      });
    }

    if (event.type === "payment_intent.succeeded") {
      const pi = event.data.object as Stripe.PaymentIntent;
      const orderId = pi.metadata?.orderId;
      if (orderId) {
        await ctx.runMutation(internal.paymentState.markPaid, {
          orderId: orderId as Id<"customerOrders">,
          paymentIntentId: pi.id,
          amount: pi.amount_received ?? pi.amount,
        });
      }
    }

    return new Response(null, { status: 200 });
  }),
});

export default http;
