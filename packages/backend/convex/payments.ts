/**
 * Payments (spec: `online-payments`) — a working stub-provider flow on the
 * canonical backend. Capture is the path that settles an order, so order
 * completion stays gated on a REAL (stubbed) settlement rather than a bare flag.
 *
 * `capturePayment` runs the provider seam (`lib/payments`) synchronously for the
 * deterministic stub, which keeps it atomic and idempotent. A real network
 * provider would move the authorize/capture calls into a Convex action behind the
 * same `PaymentProvider` interface — order/UI callers would not change.
 */

import { v } from 'convex/values';
import { internalMutation, mutation, query, type MutationCtx } from './_generated/server';
import { stubProvider } from './lib/payments/stub.js';
import { applySettlement } from './orders.js';
import type { Id } from './_generated/dataModel';

const settlementKindV = v.union(v.literal('paid'), v.literal('pay-at-counter'));
const simulateV = v.union(v.literal('decline'), v.literal('unavailable'));
const providerOutcomeV = v.union(
	v.literal('captured'),
	v.literal('failed'),
	v.literal('refunded'),
	v.literal('voided')
);

/** Latest payment for an order — drives the dashboard paid/unpaid view. */
export const getPaymentForOrder = query({
	args: { orderId: v.id('orders') },
	handler: async (ctx, args) =>
		ctx.db
			.query('payments')
			.withIndex('by_order', (q) => q.eq('orderId', args.orderId))
			.order('desc')
			.first(),
});

/**
 * Settle a dine-in/online order at checkout.
 *  - `paid` (pay-via-QR): authorize → capture via the provider; on success write
 *    a `captured` payment and settle the order. Idempotent on `idempotencyKey`.
 *  - `pay-at-counter`: record the deferred settlement CHOICE only — no capture,
 *    order stays unpaid until staff confirm the counter payment.
 */
export const capturePayment = mutation({
	args: {
		orderId: v.id('orders'),
		method: settlementKindV,
		idempotencyKey: v.string(),
		amount: v.optional(v.number()),
		simulate: v.optional(simulateV),
	},
	handler: async (ctx, args) => {
		const order = await ctx.db.get(args.orderId);
		if (!order) throw new Error('Order not found');

		const amount = args.amount ?? order.total;
		const now = Date.now();

		// Idempotency: a prior CAPTURED payment for this key is a no-op (spec).
		const priors = await ctx.db
			.query('payments')
			.withIndex('by_idempotency', (q) => q.eq('idempotencyKey', args.idempotencyKey))
			.collect();
		const captured = priors.find((p) => p.status === 'captured');
		if (captured) {
			return { status: 'captured' as const, paymentId: captured._id, idempotent: true };
		}

		if (args.method === 'pay-at-counter') {
			await ctx.db.patch(args.orderId, { settlement: 'pay-at-counter', updatedAt: now });
			return { status: 'deferred' as const, method: 'pay-at-counter' as const };
		}

		// Pay-via-QR through the provider seam.
		const provider = stubProvider;
		const intent = {
			orderId: String(args.orderId),
			amount,
			idempotencyKey: args.idempotencyKey,
			...(args.simulate ? { simulate: args.simulate } : {}),
		};
		const recordFailure = async (message: string) => {
			await ctx.db.insert('payments', {
				orderId: args.orderId,
				provider: provider.name,
				status: 'failed',
				amount,
				method: 'paid',
				idempotencyKey: args.idempotencyKey,
				createdAt: now,
				updatedAt: now,
			});
			return { status: 'failed' as const, error: message };
		};

		const auth = await provider.authorize(intent);
		if (!auth.ok) return recordFailure(auth.error.message);
		const cap = await provider.capture(auth.value);
		if (!cap.ok) return recordFailure(cap.error.message);

		const paymentId = await ctx.db.insert('payments', {
			orderId: args.orderId,
			provider: provider.name,
			status: 'captured',
			amount,
			method: 'paid',
			idempotencyKey: args.idempotencyKey,
			externalRef: cap.value.externalRef,
			createdAt: now,
			updatedAt: now,
		});
		await applySettlement(ctx, args.orderId, 'paid');
		return { status: 'captured' as const, paymentId };
	},
});

/** Staff confirm a guest paid at the counter → settles the order. */
export const recordCounterPayment = mutation({
	args: { orderId: v.id('orders') },
	handler: async (ctx, args) => applySettlement(ctx, args.orderId, 'pay-at-counter'),
});

// ── Webhook-driven settlement (spec: payment-providers) ─────────────────────
//
// A provider's async callback — NOT the client round-trip — is the authoritative
// settlement signal. This core is provider-agnostic: `http.ts` verifies the
// Comgate/Stripe signature, then calls it. Idempotency is keyed on `eventKey`
// (the provider event id) via `paymentEvents.by_event_key`, so a duplicate or
// replayed delivery is a no-op — even under concurrent delivery, Convex's
// serializable OCC makes the index read/insert conflict resolve to one winner.

interface ProviderEventArgs {
	orderId: Id<'orders'>;
	provider: string;
	eventKey: string;
	outcome: 'captured' | 'failed' | 'refunded' | 'voided';
	externalRef?: string;
	amount?: number;
}

export async function settleFromProviderEvent(ctx: MutationCtx, args: ProviderEventArgs) {
	// Idempotency: has this exact provider event already been applied?
	const seen = await ctx.db
		.query('paymentEvents')
		.withIndex('by_event_key', (q) => q.eq('eventKey', args.eventKey))
		.first();
	if (seen) return { applied: false as const, idempotent: true as const };

	const order = await ctx.db.get(args.orderId);
	if (!order) throw new Error('Order not found');
	const now = Date.now();

	// Immutable receipt of the event (also the idempotency marker for retries).
	await ctx.db.insert('paymentEvents', {
		orderId: args.orderId,
		provider: args.provider,
		type: 'webhook_received',
		eventKey: args.eventKey,
		createdAt: now,
	});

	if (args.outcome === 'captured') {
		const amount = args.amount ?? order.total;
		const paymentId = await ctx.db.insert('payments', {
			orderId: args.orderId,
			provider: args.provider,
			status: 'captured',
			amount,
			method: 'paid',
			idempotencyKey: args.eventKey,
			...(args.externalRef ? { externalRef: args.externalRef } : {}),
			createdAt: now,
			updatedAt: now,
		});
		await ctx.db.insert('paymentEvents', {
			orderId: args.orderId,
			paymentId,
			provider: args.provider,
			type: 'capture',
			toStatus: 'captured',
			...(args.externalRef ? { externalRef: args.externalRef } : {}),
			eventKey: args.eventKey,
			createdAt: now,
		});
		await applySettlement(ctx, args.orderId, 'paid');
		return { applied: true as const, status: 'captured' as const, paymentId };
	}

	// failed / refunded / voided: audited, but do NOT settle. (Refund/void state
	// transitions on the payment row are handled by the dedicated flows.)
	return { applied: true as const, status: args.outcome };
}

/** Authoritative entry the webhook (`http.ts`) calls after signature verification. */
export const applyProviderEvent = internalMutation({
	args: {
		orderId: v.id('orders'),
		provider: v.string(),
		eventKey: v.string(),
		outcome: providerOutcomeV,
		externalRef: v.optional(v.string()),
		amount: v.optional(v.number()),
	},
	handler: (ctx, args) => settleFromProviderEvent(ctx, args),
});

/**
 * DEV/local-only: drive the webhook settlement path without a real provider, so
 * the duplicate-delivery idempotency and pay-via-QR loop are verifiable on
 * localhost. Hard-disabled on a live-money deployment.
 */
export const devSimulateProviderEvent = mutation({
	args: {
		orderId: v.id('orders'),
		provider: v.optional(v.string()),
		eventKey: v.string(),
		outcome: providerOutcomeV,
		externalRef: v.optional(v.string()),
		amount: v.optional(v.number()),
	},
	handler: async (ctx, args) => {
		if (process.env.PAYMENTS_LIVE === 'true') {
			throw new Error('devSimulateProviderEvent is disabled on a live-money deployment');
		}
		return settleFromProviderEvent(ctx, { ...args, provider: args.provider ?? 'stub' });
	},
});
