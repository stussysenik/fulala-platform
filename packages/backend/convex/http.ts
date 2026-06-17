/**
 * Public HTTP entry points (spec: payment-providers). Today: the Stripe webhook
 * — the AUTHORITATIVE settlement signal (NOT the client redirect, which a user
 * can never complete or can replay). We verify the signature before trusting a
 * single byte of the body, normalize the event, then hand it to
 * `applyProviderEvent`, which is idempotent on the Stripe event id — so a
 * duplicate or replayed delivery settles exactly once.
 *
 * Each new gateway gets its OWN route + its OWN verification here, keeping
 * providers cleanly "clipped" apart (Comgate → `/comgate/webhook`, etc.).
 */
import { httpRouter } from 'convex/server';
import { httpAction } from './_generated/server';
import { internal } from './_generated/api';
import type { Id } from './_generated/dataModel';
import { parseStripeEvent, verifyStripeSignature } from './lib/payments/stripe.js';

const http = httpRouter();

http.route({
	path: '/stripe/webhook',
	method: 'POST',
	handler: httpAction(async (ctx, request) => {
		const secret = process.env.STRIPE_WEBHOOK_SECRET;
		if (!secret) return new Response('Stripe webhook not configured', { status: 503 });

		const signature = request.headers.get('stripe-signature');
		// Raw body is required for signature verification — read it verbatim.
		const payload = await request.text();
		const verified =
			signature !== null &&
			(await verifyStripeSignature({
				payload,
				header: signature,
				secret,
				nowSeconds: Math.floor(Date.now() / 1000),
			}));
		if (!verified) return new Response('Invalid signature', { status: 400 });

		let event: unknown;
		try {
			event = JSON.parse(payload);
		} catch {
			return new Response('Invalid JSON', { status: 400 });
		}

		const normalized = parseStripeEvent(event as Parameters<typeof parseStripeEvent>[0]);
		// Unhandled / not-yet-payable events: ack so Stripe stops retrying.
		if (!normalized) return new Response('ignored', { status: 200 });

		await ctx.runMutation(internal.payments.applyProviderEvent, {
			orderId: normalized.orderId as Id<'orders'>,
			provider: 'stripe',
			eventKey: normalized.eventKey,
			outcome: normalized.outcome,
			...(normalized.externalRef ? { externalRef: normalized.externalRef } : {}),
			...(normalized.amount != null ? { amount: normalized.amount } : {}),
		});
		return new Response('ok', { status: 200 });
	}),
});

export default http;
