/**
 * Prepayment — step 1: open a Stripe Checkout session for the customer's order.
 *
 * Runs server-side so the Stripe secret never reaches the browser and so the
 * amount is the total the SERVER computed (read from Convex), never a value the
 * client could tamper with. We talk to Stripe over its REST API with `fetch`,
 * so this needs no Stripe SDK dependency.
 *
 * Flow: read the active order from Convex → create a Checkout session for its
 * total → record the session id on the order (`beginCheckout`, which also
 * re-validates the lines and flips it to awaiting_payment) → return the hosted
 * Checkout URL for the browser to redirect to. The order only reaches the
 * kitchen later, when the webhook confirms payment.
 */
import { json, error } from '@sveltejs/kit';
import { env as privateEnv } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import { ConvexHttpClient } from 'convex/browser';
import { api } from '../../../../convex/_generated/api';
import type { RequestHandler } from './$types';

const STRIPE_API = 'https://api.stripe.com/v1/checkout/sessions';
const CURRENCY = 'czk'; // Fulala's base currency
const MINOR_PER_UNIT = 100; // 100 haléř per koruna

export const POST: RequestHandler = async ({ request, url }) => {
	const stripeKey = privateEnv.STRIPE_SECRET_KEY;
	const convexUrl = publicEnv.PUBLIC_CONVEX_URL ?? process.env.VITE_CONVEX_URL;

	if (!stripeKey) throw error(503, 'Payments are not configured');
	if (!convexUrl) throw error(503, 'Backend is not configured');

	let body: { sessionId?: string };
	try {
		body = await request.json();
	} catch {
		throw error(400, 'Invalid request body');
	}
	const sessionId = body.sessionId;
	if (!sessionId) throw error(400, 'Missing sessionId');

	const convex = new ConvexHttpClient(convexUrl);

	// Authoritative order snapshot from the server.
	const order = await convex.query(api.orders.getOrder, { sessionId });
	if (!order) throw error(404, 'No active order');
	if (!order.items.length) throw error(400, 'Your cart is empty');
	if (!order.tableId) throw error(400, 'No table assigned — scan your table QR again');
	if (order.total <= 0) throw error(400, 'Order total is invalid');

	const amountMinor = order.total * MINOR_PER_UNIT;
	const itemCount = order.items.reduce(
		(n: number, i: { quantity: number }) => n + i.quantity,
		0
	);
	const label = order.tableLabel ?? order.tableNumber ?? '—';

	// Stripe Checkout session via REST (form-encoded). One aggregate line item
	// labelled with the table, charged for the exact server total.
	const form = new URLSearchParams();
	form.set('mode', 'payment');
	form.set('success_url', `${url.origin}/order/success?session_id={CHECKOUT_SESSION_ID}`);
	form.set('cancel_url', `${url.origin}/order`);
	form.set('line_items[0][quantity]', '1');
	form.set('line_items[0][price_data][currency]', CURRENCY);
	form.set('line_items[0][price_data][unit_amount]', String(amountMinor));
	form.set('line_items[0][price_data][product_data][name]', `Fulala order — Table ${label}`);
	form.set(
		'line_items[0][price_data][product_data][description]',
		`${itemCount} item${itemCount === 1 ? '' : 's'}`
	);
	form.set('metadata[sessionId]', sessionId);
	form.set('metadata[tableLabel]', label);

	const stripeRes = await fetch(STRIPE_API, {
		method: 'POST',
		headers: {
			Authorization: `Bearer ${stripeKey}`,
			'Content-Type': 'application/x-www-form-urlencoded'
		},
		body: form
	});

	const session = await stripeRes.json();
	if (!stripeRes.ok || !session?.id || !session?.url) {
		console.error('Stripe session creation failed:', session?.error ?? session);
		throw error(502, 'Could not start payment');
	}

	// Record the provider reference and lock the order for payment. If this
	// throws (e.g. a line became invalid), the unpaid Stripe session simply
	// expires — no money has moved.
	await convex.mutation(api.orders.beginCheckout, {
		sessionId,
		paymentRef: session.id,
		provider: 'stripe'
	});

	return json({ url: session.url });
};
