/**
 * Deterministic localhost stub provider (spec: "stub provider simulates
 * authorize/capture/refund deterministically ... full pay-via-QR flow
 * demonstrable end-to-end on localhost"). No network, no credentials.
 *
 * Refs are derived from the idempotency key (no randomness) so the same intent
 * always yields the same externalRef — which keeps capture idempotent end-to-end.
 * `simulate: 'decline' | 'unavailable'` drives the typed-error path; an amount of
 * zero or less is rejected as `invalid_amount`.
 */

import type {
	AuthRef,
	AuthorizeIntent,
	CaptureRef,
	PaymentProvider,
	Result,
} from './provider.js';

export const stubProvider: PaymentProvider = {
	name: 'stub',

	async authorize(intent: AuthorizeIntent): Promise<Result<AuthRef>> {
		if (intent.simulate === 'decline') {
			return { ok: false, error: { kind: 'declined', message: 'Card declined (stub)' } };
		}
		if (intent.simulate === 'unavailable') {
			return {
				ok: false,
				error: { kind: 'provider_unavailable', message: 'Gateway unavailable (stub)' },
			};
		}
		if (!Number.isInteger(intent.amount) || intent.amount <= 0) {
			return { ok: false, error: { kind: 'invalid_amount', message: 'Amount must be > 0 haléř' } };
		}
		return { ok: true, value: { externalRef: `stub_auth_${intent.idempotencyKey}` } };
	},

	async capture(ref: AuthRef): Promise<Result<CaptureRef>> {
		return { ok: true, value: { externalRef: ref.externalRef.replace('auth', 'cap') } };
	},

	async refund(ref: CaptureRef): Promise<Result<{ refundRef: string }>> {
		return { ok: true, value: { refundRef: ref.externalRef.replace('cap', 'refund') } };
	},
};
