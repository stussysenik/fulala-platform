/**
 * Prepayment — step 2: the Stripe webhook. THIS is the source of truth for
 * money; the browser redirect to /order/success is only a hint.
 *
 * Security posture:
 *  - Verifies Stripe's signature over the RAW request body with the webhook
 *    secret (HMAC-SHA256 via Web Crypto — no Stripe SDK needed).
 *  - Rejects stale signatures (replay window).
 *  - Idempotent: the Convex mutations dedupe on the Stripe event id, so retries
 *    can't double-process.
 *  - The order is released to the kitchen (status -> paid) only after the amount
 *    is confirmed to match the server-computed total.
 */
import { env as privateEnv } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import { ConvexHttpClient } from 'convex/browser';
import { api } from '../../../../convex/_generated/api';
import type { RequestHandler } from './$types';

const TOLERANCE_SECONDS = 300; // reject signatures older than 5 minutes

function timingSafeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}

async function verifySignature(
	payload: string,
	header: string | null,
	secret: string
): Promise<boolean> {
	if (!header) return false;
	const parts: Record<string, string> = {};
	for (const kv of header.split(',')) {
		const [k, val] = kv.split('=');
		if (k && val) parts[k.trim()] = val.trim();
	}
	const t = parts['t'];
	const v1 = parts['v1'];
	if (!t || !v1) return false;

	// Replay protection.
	const age = Math.floor(Date.now() / 1000) - Number(t);
	if (!Number.isFinite(age) || Math.abs(age) > TOLERANCE_SECONDS) return false;

	const enc = new TextEncoder();
	const key = await crypto.subtle.importKey(
		'raw',
		enc.encode(secret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign']
	);
	const sig = await crypto.subtle.sign('HMAC', key, enc.encode(`${t}.${payload}`));
	const expected = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
	return timingSafeEqual(expected, v1);
}

export const POST: RequestHandler = async ({ request }) => {
	const secret = privateEnv.STRIPE_WEBHOOK_SECRET;
	const convexUrl = publicEnv.PUBLIC_CONVEX_URL ?? process.env.VITE_CONVEX_URL;
	if (!secret || !convexUrl) {
		return new Response('Webhook not configured', { status: 503 });
	}

	// Must read the RAW body for signature verification.
	const payload = await request.text();
	const valid = await verifySignature(payload, request.headers.get('stripe-signature'), secret);
	if (!valid) {
		return new Response('Invalid signature', { status: 400 });
	}

	let event: any;
	try {
		event = JSON.parse(payload);
	} catch {
		return new Response('Invalid payload', { status: 400 });
	}

	const convex = new ConvexHttpClient(convexUrl);
	const obj = event?.data?.object ?? {};
	const paymentRef: string | undefined = obj.id;

	try {
		switch (event.type) {
			case 'checkout.session.completed': {
				// Only release the order if Stripe says it's actually paid.
				if (paymentRef && obj.payment_status === 'paid') {
					await convex.mutation(api.orders.confirmPayment, {
						paymentRef,
						amountPaidMinor: Number(obj.amount_total ?? 0),
						eventId: event.id,
						provider: 'stripe',
						eventType: event.type
					});
				}
				break;
			}
			case 'checkout.session.expired':
			case 'checkout.session.async_payment_failed': {
				if (paymentRef) {
					await convex.mutation(api.orders.failPayment, {
						paymentRef,
						eventId: event.id,
						provider: 'stripe',
						eventType: event.type
					});
				}
				break;
			}
			default:
				// Acknowledge unhandled events so Stripe stops retrying them.
				break;
		}
	} catch (e) {
		console.error('Webhook processing error:', e);
		// 500 tells Stripe to retry; our mutations are idempotent so that's safe.
		return new Response('Processing error', { status: 500 });
	}

	return new Response('ok', { status: 200 });
};
