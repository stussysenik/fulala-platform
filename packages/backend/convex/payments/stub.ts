/**
 * Stub payment provider — makes the full pay-via-QR loop demonstrable on
 * localhost with no Stripe account. `createIntent` "captures" instantly so the
 * order can settle and complete end-to-end in a demo. Swapping in {@link
 * import("./stripe").StripeProvider} changes nothing above this seam.
 */
import type {
  CreateIntentInput,
  IntentResult,
  PaymentProvider,
  WebhookParse,
} from "./provider";

export class StubProvider implements PaymentProvider {
  readonly name = "stub";

  createIntent(input: CreateIntentInput): Promise<IntentResult> {
    // Deterministic fake intent id keyed by the idempotency key.
    return Promise.resolve({
      intentId: `stub_${input.idempotencyKey}`,
      initialStatus: "settled",
    });
  }

  parseWebhook(rawBody: string): Promise<WebhookParse> {
    // The stub "gateway" posts back `{ intentId, outcome, eventId, rank }`.
    try {
      const body = JSON.parse(rawBody) as {
        intentId?: string;
        outcome?: "captured" | "failed";
        eventId?: string;
        rank?: number;
      };
      if (!body.intentId || !body.eventId || !body.outcome) {
        return Promise.resolve({ kind: "ignored" });
      }
      return Promise.resolve({
        kind: "event",
        event: {
          eventId: body.eventId,
          intentId: body.intentId,
          outcome: body.outcome,
          rank: body.rank ?? 0,
        },
      });
    } catch {
      return Promise.resolve({ kind: "invalid", reason: "unparseable body" });
    }
  }
}
