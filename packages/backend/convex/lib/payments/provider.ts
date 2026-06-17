/**
 * Provider-agnostic payment seam (spec: `online-payments`). The concrete gateway
 * (stub today; Comgate/Stripe/GoPay later) is the ONLY thing that changes when
 * the provider is swapped — order creation, the pay flow, and the dashboard are
 * defined against this interface, never against a concrete gateway.
 *
 * Every operation returns a typed discriminated `Result` rather than throwing, so
 * gateway failures surface as data the caller can branch on (spec: "gateway
 * failures surface as typed errors, not thrown opaque exceptions"). Operations
 * are async to leave room for a real network provider behind the same shape
 * (which would move the call into a Convex action — callers stay unchanged).
 */

export type PaymentErrorKind = 'declined' | 'provider_unavailable' | 'invalid_amount';

export interface PaymentError {
	kind: PaymentErrorKind;
	message: string;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: PaymentError };

/** What the caller wants to charge. Amount is integer haléř (Cents). */
export interface AuthorizeIntent {
	orderId: string;
	amount: number;
	idempotencyKey: string;
	/** Localhost-only failure injection for the declined-path scenario. */
	simulate?: 'decline' | 'unavailable';
}

export interface AuthRef {
	externalRef: string;
}
export interface CaptureRef {
	externalRef: string;
}

export interface PaymentProvider {
	readonly name: string;
	authorize(intent: AuthorizeIntent): Promise<Result<AuthRef>>;
	capture(ref: AuthRef): Promise<Result<CaptureRef>>;
	refund(ref: CaptureRef): Promise<Result<{ refundRef: string }>>;
}

// ── Hosted-checkout seam (real gateways: Stripe today, Comgate next) ──────────
//
// A redirect/webhook gateway is a DIFFERENT shape than the synchronous stub: it
// hosts the payment UI and settles ASYNCHRONOUSLY via a signed webhook. So the
// seam is "open a checkout" + "parse a verified webhook" rather than a blocking
// authorize→capture. The webhook — never the client redirect — is authoritative.

/** A hosted-redirect checkout request. Amount is integer haléř (Cents). */
export interface CheckoutIntent {
	orderId: string;
	amount: number;
	/** ISO-4217 currency (e.g. 'CZK'). */
	currency: string;
	/** Caller-chosen key → the gateway opens at most one session per key. */
	idempotencyKey: string;
	successUrl: string;
	cancelUrl: string;
	/** Human label shown on the hosted page / statement. */
	description?: string;
}

export interface CheckoutSession {
	/** Provider-hosted URL to redirect the customer to. */
	redirectUrl: string;
	/** Provider session/intent id — persisted as `payments.intentRef`. */
	intentRef: string;
}

/** A normalized, provider-agnostic settlement event parsed from a webhook. */
export interface NormalizedProviderEvent {
	orderId: string;
	/** Provider event id — the webhook idempotency key (`paymentEvents.eventKey`). */
	eventKey: string;
	outcome: 'captured' | 'failed' | 'refunded' | 'voided';
	externalRef?: string;
	amount?: number;
}

/**
 * A redirect/webhook gateway (Stripe, Comgate, GoPay). Signature verification +
 * event parsing live as provider-specific functions (they need the raw body and
 * the signing secret), so each gateway stays cleanly "clipped" behind its own
 * `http.ts` route.
 */
export interface HostedCheckoutProvider {
	readonly name: string;
	createCheckout(intent: CheckoutIntent): Promise<Result<CheckoutSession>>;
}
