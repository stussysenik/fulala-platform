/**
 * Stripe adapter (spec: payment-providers). Talks to Stripe's REST API over
 * `fetch` — no SDK dependency, so the Convex bundle stays lean and this runs in
 * the default Convex runtime, which already ships `fetch` + Web Crypto. Three
 * responsibilities, each independently testable:
 *
 *   1. `createStripeCheckout` — open a hosted Checkout Session (one-time payment).
 *      Per Stripe best practice we OMIT `payment_method_types`, which enables
 *      dynamic payment methods: Stripe shows the best options per customer
 *      (cards + Apple/Google Pay in CZ) and ranks them for conversion, all
 *      managed from the Dashboard with zero code change.
 *   2. `verifyStripeSignature` — authenticate a webhook delivery (HMAC-SHA256
 *      over the signed payload) WITHOUT the SDK, plus a freshness window to blunt
 *      replay. An unverified event is never trusted.
 *   3. `parseStripeEvent` — normalize a verified event to our provider-agnostic
 *      settlement shape; unhandled types map to `null` (the webhook still 200s).
 *
 * Money is integer haléř end-to-end — Stripe's smallest-unit `unit_amount` for
 * CZK *is* haléř, so our amount maps 1:1 with no conversion.
 *
 * Why hand-rolled signature verification instead of `stripe.webhooks`: the SDK's
 * sync `constructEvent` needs Node crypto; this Web-Crypto version runs in the
 * Convex HTTP runtime and is unit-tested against Stripe's documented scheme.
 */

import type {
	CheckoutIntent,
	CheckoutSession,
	HostedCheckoutProvider,
	NormalizedProviderEvent,
	Result,
} from './provider.js';

const STRIPE_API = 'https://api.stripe.com/v1';
/** Pin the API version so Stripe response shapes never shift under us. */
const STRIPE_API_VERSION = '2026-05-27.dahlia';
/** Reject deliveries whose signed timestamp is older than this (replay guard). */
const DEFAULT_TOLERANCE_SECONDS = 300;

// ── 1. Hosted Checkout Session ───────────────────────────────────────────────

export async function createStripeCheckout(
	intent: CheckoutIntent,
	secretKey: string
): Promise<Result<CheckoutSession>> {
	if (!Number.isInteger(intent.amount) || intent.amount <= 0) {
		return { ok: false, error: { kind: 'invalid_amount', message: 'Amount must be > 0 haléř' } };
	}

	// Stripe wants form-encoded bodies. NOTE: no `payment_method_types` — omitting
	// it is what turns on dynamic payment methods (best practice; do not add it).
	const form = new URLSearchParams({
		mode: 'payment',
		success_url: intent.successUrl,
		cancel_url: intent.cancelUrl,
		// Lets the webhook map the session back to our order.
		client_reference_id: intent.orderId,
		'line_items[0][quantity]': '1',
		'line_items[0][price_data][currency]': intent.currency.toLowerCase(),
		'line_items[0][price_data][unit_amount]': String(intent.amount),
		'line_items[0][price_data][product_data][name]': intent.description ?? `Order ${intent.orderId}`,
		// Mirror the order id onto the PaymentIntent so PI-level events resolve too.
		'payment_intent_data[metadata][orderId]': intent.orderId,
		'metadata[orderId]': intent.orderId,
	});

	let res: Response;
	try {
		res = await fetch(`${STRIPE_API}/checkout/sessions`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${secretKey}`,
				'Content-Type': 'application/x-www-form-urlencoded',
				'Stripe-Version': STRIPE_API_VERSION,
				// A retried startPayment with the same key never opens a 2nd session.
				'Idempotency-Key': intent.idempotencyKey,
			},
			body: form.toString(),
		});
	} catch (e) {
		return {
			ok: false,
			error: { kind: 'provider_unavailable', message: `Stripe unreachable: ${(e as Error).message}` },
		};
	}

	const body = (await res.json().catch(() => ({}))) as {
		id?: string;
		url?: string;
		error?: { message?: string };
	};
	if (!res.ok || !body.url || !body.id) {
		return {
			ok: false,
			error: { kind: 'declined', message: body.error?.message ?? `Stripe error (HTTP ${res.status})` },
		};
	}
	return { ok: true, value: { redirectUrl: body.url, intentRef: body.id } };
}

/** Provider-interface wrapper so callers treat Stripe like any hosted gateway. */
export function stripeProvider(secretKey: string): HostedCheckoutProvider {
	return {
		name: 'stripe',
		createCheckout: (intent) => createStripeCheckout(intent, secretKey),
	};
}

// ── 2. Webhook signature verification ────────────────────────────────────────

const encoder = new TextEncoder();

function toHex(buf: ArrayBuffer): string {
	return Array.from(new Uint8Array(buf))
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');
}

/** Constant-time compare — never leak match progress via timing. */
function timingSafeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}

interface VerifyInput {
	payload: string;
	header: string;
	secret: string;
	nowSeconds: number;
	toleranceSeconds?: number;
}

/**
 * Verify a Stripe `Stripe-Signature` header (`t=...,v1=...`). Recomputes
 * HMAC-SHA256 over `${t}.${payload}` with the signing secret and compares it
 * (constant-time) against the delivered `v1`, then enforces a freshness window.
 * Equivalent to `stripe.webhooks.constructEvent`'s signature check, SDK-free.
 */
export async function verifyStripeSignature({
	payload,
	header,
	secret,
	nowSeconds,
	toleranceSeconds = DEFAULT_TOLERANCE_SECONDS,
}: VerifyInput): Promise<boolean> {
	let timestamp = '';
	const v1: string[] = [];
	for (const part of header.split(',')) {
		const [k, val] = part.trim().split('=');
		if (k === 't' && val) timestamp = val;
		else if (k === 'v1' && val) v1.push(val);
	}
	if (!timestamp || v1.length === 0) return false;

	const ts = Number(timestamp);
	if (!Number.isFinite(ts) || Math.abs(nowSeconds - ts) > toleranceSeconds) return false;

	const key = await crypto.subtle.importKey(
		'raw',
		encoder.encode(secret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign']
	);
	const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(`${timestamp}.${payload}`));
	const expected = toHex(mac);
	return v1.some((candidate) => timingSafeEqual(candidate, expected));
}

// ── 3. Event normalization ───────────────────────────────────────────────────

interface StripeEvent {
	id?: string;
	type?: string;
	data?: { object?: Record<string, unknown> };
}

function orderIdFrom(obj: Record<string, unknown>): string | undefined {
	const direct = obj.client_reference_id;
	if (typeof direct === 'string' && direct) return direct;
	const meta = obj.metadata as Record<string, unknown> | undefined;
	const fromMeta = meta?.orderId;
	return typeof fromMeta === 'string' && fromMeta ? fromMeta : undefined;
}

/**
 * Map a (verified) Stripe event to our provider-agnostic settlement event.
 * Returns `null` for events we don't act on — the webhook still 200s so Stripe
 * stops retrying. `eventKey` is the Stripe event id → webhook idempotency.
 *
 * NOTE: `charge.refunded` carries no order id unless the charge itself was
 * tagged; until a `by_intent_ref` lookup lands, a refund without a resolvable
 * order id is ignored here rather than mis-settled. The capture (revenue) path
 * is fully handled.
 */
export function parseStripeEvent(event: StripeEvent): NormalizedProviderEvent | null {
	const id = event.id;
	const obj = event.data?.object ?? {};
	if (!id || !event.type) return null;

	switch (event.type) {
		case 'checkout.session.completed':
		case 'checkout.session.async_payment_succeeded': {
			if (obj.payment_status && obj.payment_status !== 'paid') return null;
			const orderId = orderIdFrom(obj);
			if (!orderId) return null;
			return {
				orderId,
				eventKey: id,
				outcome: 'captured',
				...(typeof obj.payment_intent === 'string' ? { externalRef: obj.payment_intent } : {}),
				...(typeof obj.amount_total === 'number' ? { amount: obj.amount_total } : {}),
			};
		}
		case 'checkout.session.async_payment_failed':
		case 'payment_intent.payment_failed': {
			const orderId = orderIdFrom(obj);
			if (!orderId) return null;
			return { orderId, eventKey: id, outcome: 'failed' };
		}
		case 'charge.refunded': {
			const orderId = orderIdFrom(obj);
			if (!orderId) return null;
			return {
				orderId,
				eventKey: id,
				outcome: 'refunded',
				...(typeof obj.payment_intent === 'string' ? { externalRef: obj.payment_intent } : {}),
			};
		}
		default:
			return null;
	}
}
