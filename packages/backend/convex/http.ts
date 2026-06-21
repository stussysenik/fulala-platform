/**
 * HTTP endpoints — the payment gateway's callback surface. The raw body is read
 * verbatim (signature verification needs the exact bytes), parsing/verification
 * is delegated to the Node action, and a recognized event is applied through the
 * idempotent `applyOutcome` mutation. A bad signature is a 400, a duplicate is a
 * silent 200 — the gateway must see success so it stops retrying.
 */
import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import type { ActionCtx } from "./_generated/server";
import { auth } from "./auth";

async function handleWebhook(
  ctx: ActionCtx,
  request: Request,
  providerName: string,
  signatureHeader: string | null,
): Promise<Response> {
  const rawBody = await request.text();
  const signature = signatureHeader
    ? request.headers.get(signatureHeader)
    : null;

  const parsed = await ctx.runAction(internal.paymentActions.parseWebhookEvent, {
    provider: providerName,
    rawBody,
    signature,
  });

  if (parsed.kind === "invalid") {
    return new Response(parsed.reason, { status: 400 });
  }
  if (parsed.kind === "event") {
    await ctx.runMutation(internal.payments.applyOutcome, {
      provider: providerName,
      eventId: parsed.event.eventId,
      intentId: parsed.event.intentId,
      outcome: parsed.event.outcome,
      rank: parsed.event.rank,
    });
  }
  return new Response(null, { status: 200 });
}

const http = httpRouter();

// Convex Auth routes (/api/auth/*) — sign-in, sign-out, token refresh.
auth.addHttpRoutes(http);

http.route({
  path: "/webhooks/stripe",
  method: "POST",
  handler: httpAction((ctx, request) =>
    handleWebhook(ctx, request, "stripe", "stripe-signature"),
  ),
});

http.route({
  path: "/webhooks/stub",
  method: "POST",
  handler: httpAction((ctx, request) =>
    handleWebhook(ctx, request, "stub", null),
  ),
});

export default http;
