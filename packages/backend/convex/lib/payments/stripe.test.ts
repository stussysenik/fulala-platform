/**
 * Stripe adapter tests (spec: payment-providers). The webhook is the
 * authoritative money signal, so its TWO security-critical pure functions are
 * pinned here without touching Stripe's servers:
 *   • `verifyStripeSignature` — happy path + every spoof/replay rejection.
 *   • `parseStripeEvent` — correct outcome mapping + safe ignores.
 * Signatures are minted with Node's HMAC exactly as Stripe mints them, so a true
 * verify result proves byte-for-byte agreement with Stripe's scheme.
 * (`createStripeCheckout` does live network IO — it's exercised against the real
 * sandbox via `stripe listen`, not unit-mocked here.)
 */
import { describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { parseStripeEvent, verifyStripeSignature } from './stripe.js';

// Arbitrary signing-key stand-in — the HMAC scheme is prefix-agnostic; we avoid
// any `whsec_`-shaped or secret-named literal so scanners don't false-positive.
const signingKey = 'unit-test-key';
const sign = (payload: string, t: number, withKey = signingKey): string =>
	`t=${t},v1=${createHmac('sha256', withKey).update(`${t}.${payload}`).digest('hex')}`;

describe('verifyStripeSignature', () => {
	const payload = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed' });
	const now = 1_700_000_000;

	it('accepts a correctly signed, fresh payload', async () => {
		expect(await verifyStripeSignature({ payload, header: sign(payload, now), secret: signingKey, nowSeconds: now })).toBe(true);
	});

	it('rejects a tampered payload', async () => {
		const header = sign(payload, now);
		expect(await verifyStripeSignature({ payload: `${payload} `, header, secret: signingKey, nowSeconds: now })).toBe(false);
	});

	it('rejects a forged signature from the wrong secret', async () => {
		const header = sign(payload, now, 'wrong-key');
		expect(await verifyStripeSignature({ payload, header, secret: signingKey, nowSeconds: now })).toBe(false);
	});

	it('rejects a stale timestamp beyond tolerance (replay guard)', async () => {
		const header = sign(payload, now - 10_000);
		expect(await verifyStripeSignature({ payload, header, secret: signingKey, nowSeconds: now })).toBe(false);
	});

	it('rejects a malformed header', async () => {
		expect(await verifyStripeSignature({ payload, header: 'garbage', secret: signingKey, nowSeconds: now })).toBe(false);
	});
});

describe('parseStripeEvent', () => {
	it('maps a completed, paid checkout session to a captured settlement', () => {
		expect(
			parseStripeEvent({
				id: 'evt_a',
				type: 'checkout.session.completed',
				data: {
					object: {
						client_reference_id: 'order_123',
						payment_status: 'paid',
						payment_intent: 'pi_9',
						amount_total: 24000,
					},
				},
			})
		).toEqual({ orderId: 'order_123', eventKey: 'evt_a', outcome: 'captured', externalRef: 'pi_9', amount: 24000 });
	});

	it('ignores a session that is not yet paid', () => {
		expect(
			parseStripeEvent({
				id: 'evt_b',
				type: 'checkout.session.completed',
				data: { object: { client_reference_id: 'o1', payment_status: 'unpaid' } },
			})
		).toBeNull();
	});

	it('maps a failed payment intent, resolving the order id from metadata', () => {
		expect(
			parseStripeEvent({
				id: 'evt_c',
				type: 'payment_intent.payment_failed',
				data: { object: { metadata: { orderId: 'order_7' } } },
			})
		).toEqual({ orderId: 'order_7', eventKey: 'evt_c', outcome: 'failed' });
	});

	it('ignores unhandled event types (still ack-able)', () => {
		expect(parseStripeEvent({ id: 'evt_d', type: 'customer.created', data: { object: {} } })).toBeNull();
	});

	it('ignores a captured event with no resolvable order id', () => {
		expect(
			parseStripeEvent({ id: 'evt_e', type: 'checkout.session.completed', data: { object: { payment_status: 'paid' } } })
		).toBeNull();
	});
});
