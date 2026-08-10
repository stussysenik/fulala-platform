import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import Stripe from "stripe";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { qerkoRail, isQerkoConfigured, type QerkoSettlement } from "./lib/qerko";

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

/**
 * Qerko settlement callback — the source of truth for a Qerko "paid", mirroring
 * the Stripe webhook. Qerko POSTs the settled payment here; we verify the
 * callback (the rail authenticates it), then settle the order via the internal
 * `markQerkoPaid` mutation, which confirms any bound reservation in the same tx.
 *
 * Without Qerko configured (no QERKO_API_KEY / QERKO_ENABLED) we refuse with
 * "not configured" — the same contract as the Stripe endpoint — so a callback
 * arriving before provisioning is a clean 400, not a crash.
 *
 * Point the Qerko callback at:  <CONVEX_SITE_URL>/qerko/callback
 */
http.route({
  path: "/qerko/callback",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    if (!isQerkoConfigured()) {
      return new Response("Qerko callback not configured", { status: 400 });
    }
    const signature = request.headers.get("x-qerko-signature");
    const body = await request.text();
    let settlement: QerkoSettlement | null;
    try {
      settlement = await qerkoRail().verifyCallback({ body, signature });
    } catch {
      return new Response("Qerko verification failed", { status: 400 });
    }
    if (!settlement || !settlement.settled) {
      return new Response("No settlement in callback", { status: 400 });
    }
    // The reference is `<prefix>:<orderId>`-shaped in live mode; the stub uses
    // `qerko_stub_<orderId>`. Resolve the order by matching the reference.
    const orderId = orderIdFromQerkoReference(settlement.reference);
    if (!orderId) {
      return new Response("Unknown reference", { status: 404 });
    }
    await ctx.runMutation(internal.paymentState.markQerkoPaid, {
      orderId,
      reference: settlement.reference,
      tip: settlement.tip,
    });
    return new Response(null, { status: 200 });
  }),
});

export default http;

/**
 * Resolve the Fulala order id a Qerko reference belongs to. The stub rail names
 * its references `qerko_stub_<orderId>`; the live rail's naming is unknown until
 * the integration is provisioned (add-qerko-tender task 3), so the live path is
 * best-effort and only compiles against the stub shape today.
 */
function orderIdFromQerkoReference(reference: string): Id<"customerOrders"> | null {
  const stub = reference.match(/^qerko_stub_(.+)$/);
  if (stub) return stub[1] as Id<"customerOrders">;
  return null;
}
