/**
 * Payment provider seam — the typed IO edge. Everything above this interface
 * (order lifecycle, settlement guard) is provider-agnostic; only the files in
 * this folder know what "Stripe" is. Business failures (declined card, gateway
 * error) are returned as typed results, never thrown — so a declined payment is
 * a value the mutation handles, not an exception that aborts the transaction.
 * (This is the place Effect.ts would wrap if/when we adopt it; the discriminated
 * unions below give the same "never throw on business failure" guarantee.)
 */

export interface CreateIntentInput {
  orderId: string;
  /** Amount in integer minor units (haléř) — same unit as Stripe expects for CZK. */
  amount: number;
  currency: string; // "czk"
  /** `${orderId}:${attempt}` — sent to the gateway so retries don't double-charge. */
  idempotencyKey: string;
}

export interface IntentResult {
  intentId: string;
  /** Returned to the client to confirm the payment (Stripe); absent for stub. */
  clientSecret?: string;
  /** 'settled' = instantly captured (stub/pay-now); 'authorizing' = awaiting confirm. */
  initialStatus: "authorizing" | "settled";
}

/** Normalized webhook event after signature verification + parsing. */
export interface NormalizedEvent {
  eventId: string;
  intentId: string;
  outcome: "captured" | "failed";
  /** Monotonic guard against out-of-order delivery. */
  rank: number;
}

export type WebhookParse =
  | { kind: "event"; event: NormalizedEvent }
  | { kind: "ignored" } // a well-formed event we don't act on
  | { kind: "invalid"; reason: string }; // bad signature / unparseable

export interface PaymentProvider {
  readonly name: string;
  createIntent(input: CreateIntentInput): Promise<IntentResult>;
  /** Verify the signature and normalize a raw webhook body. Never throws. */
  parseWebhook(rawBody: string, signature: string | null): Promise<WebhookParse>;
}
