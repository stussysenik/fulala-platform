/**
 * Routing policy tests (spec: payment-providers — provider routing is auditable
 * and degrades gracefully). Pure function → exhaustive truth-table style.
 */
import { describe, expect, it } from 'vitest';
import { resolveProvider, type ProviderName, type PaymentChannel } from './router.js';

const env = (comgateReady: boolean, stripeReady: boolean, override?: ProviderName) => ({
	comgateReady,
	stripeReady,
	// Omit when absent — `exactOptionalPropertyTypes` forbids an explicit `undefined`.
	...(override ? { override } : {}),
});

describe('resolveProvider', () => {
	it('falls back to stub when no real provider is configured', () => {
		for (const channel of ['qr', 'online', 'staff'] as PaymentChannel[]) {
			expect(resolveProvider({ channel, currency: 'CZK', env: env(false, false) })).toBe('stub');
		}
	});

	it('routes QR/dine-in CZK to Comgate when configured', () => {
		expect(resolveProvider({ channel: 'qr', currency: 'CZK', env: env(true, true) })).toBe('comgate');
		expect(resolveProvider({ channel: 'staff', currency: 'CZK', env: env(true, false) })).toBe('comgate');
	});

	it('routes online orders to Stripe when configured', () => {
		expect(resolveProvider({ channel: 'online', currency: 'CZK', env: env(true, true) })).toBe('stripe');
	});

	it('routes any non-CZK currency to Stripe when configured', () => {
		expect(resolveProvider({ channel: 'qr', currency: 'EUR', env: env(true, true) })).toBe('stripe');
	});

	it('degrades to the available real provider when the preferred one is down', () => {
		// QR/CZK would prefer Comgate, but only Stripe is up.
		expect(resolveProvider({ channel: 'qr', currency: 'CZK', env: env(false, true) })).toBe('stripe');
		// Online would prefer Stripe, but only Comgate is up (and CZK).
		expect(resolveProvider({ channel: 'online', currency: 'CZK', env: env(true, false) })).toBe('comgate');
	});

	it('honors a valid override', () => {
		expect(resolveProvider({ channel: 'qr', currency: 'CZK', env: env(true, true, 'stripe') })).toBe('stripe');
		expect(resolveProvider({ channel: 'online', currency: 'CZK', env: env(true, true, 'stub') })).toBe('stub');
	});

	it('ignores an override naming an unconfigured provider', () => {
		// Override says comgate but comgate is not ready → fall through to policy (stripe).
		expect(resolveProvider({ channel: 'online', currency: 'CZK', env: env(false, true, 'comgate') })).toBe('stripe');
	});
});
