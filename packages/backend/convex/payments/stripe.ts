/**
 * Stripe payment provider — the real gateway, behind the same {@link
 * PaymentProvider} seam as the stub. CZK amounts map 1:1 to Stripe's minor-unit
 * integer (haléř), so our `Cents` is exactly Stripe's `amount`. Webhook
 * signatures are verified before any event is trusted; a bad signature returns
 * `{ kind: "invalid" }` rather than throwing.
 *
 * Required Convex env vars (set in the dashboard, never in code):
 *   STRIPE_SECRET_KEY        — sk_test_… / sk_live_…
 *   STRIPE_WEBHOOK_SECRET    — whsec_…
 */
import Stripe from "stripe";
import type {
  CreateIntentInput,
  IntentResult,
  PaymentProvider,
  WebhookParse,
} from "./provider";

export class StripeProvider implements PaymentProvider {
  readonly name = "stripe";
  private readonly stripe: Stripe;
  private readonly webhookSecret: string;

  constructor(secretKey: string, webhookSecret: string) {
    this.stripe = new Stripe(secretKey, { apiVersion: "2025-02-24.acacia" });
    this.webhookSecret = webhookSecret;
  }

  async createIntent(input: CreateIntentInput): Promise<IntentResult> {
    const intent = await this.stripe.paymentIntents.create(
      {
        amount: input.amount, // Cents === haléř === Stripe minor unit for CZK
        currency: input.currency,
        metadata: { orderId: input.orderId },
        automatic_payment_methods: { enabled: true },
      },
      { idempotencyKey: input.idempotencyKey },
    );
    // Only set clientSecret when present — exactOptionalPropertyTypes forbids
    // assigning `undefined` to an optional field.
    const result: IntentResult = {
      intentId: intent.id,
      initialStatus: "authorizing",
    };
    if (intent.client_secret) result.clientSecret = intent.client_secret;
    return result;
  }

  async parseWebhook(
    rawBody: string,
    signature: string | null,
  ): Promise<WebhookParse> {
    if (!signature) return { kind: "invalid", reason: "missing signature" };
    let event: Stripe.Event;
    try {
      event = await this.stripe.webhooks.constructEventAsync(
        rawBody,
        signature,
        this.webhookSecret,
      );
    } catch (err) {
      return { kind: "invalid", reason: (err as Error).message };
    }

    if (
      event.type === "payment_intent.succeeded" ||
      event.type === "payment_intent.payment_failed"
    ) {
      const intent = event.data.object as Stripe.PaymentIntent;
      return {
        kind: "event",
        event: {
          eventId: event.id,
          intentId: intent.id,
          outcome:
            event.type === "payment_intent.succeeded" ? "captured" : "failed",
          rank: event.created,
        },
      };
    }
    return { kind: "ignored" };
  }
}

/** Build the active provider from Convex env — Stripe if configured, else stub. */
export function resolveProvider(): PaymentProvider | null {
  const key = process.env.STRIPE_SECRET_KEY;
  const whsec = process.env.STRIPE_WEBHOOK_SECRET;
  if (key && whsec) return new StripeProvider(key, whsec);
  return null;
}
