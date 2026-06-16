/**
 * Order lifecycle over the canonical model — the headless contract any client
 * (web now, native later) drives purely through these functions.
 *
 * The transition rules here MIRROR `@fulala/domain`'s orderMachine (whose tests
 * guarantee the edges): structural legality via `canTransition`, plus the two
 * machine guards — completion requires settlement, and `ready → completed`
 * (skipping `served`) is takeout-only. Server is authoritative on price: totals
 * are recomputed from current menu data and the single VAT source at every
 * mutation, never trusted from the client.
 */

import { v } from 'convex/values';
import {
	canTransition,
	computeTotals,
	pragueDayKey,
	validateSelections,
	BOARD_STATUSES,
	type Cents,
	type OrderStatus,
	type PricedLine,
} from '@fulala/domain';
import { mutation, query, type MutationCtx } from './_generated/server';
import type { Id } from './_generated/dataModel';
import { readVatConfig } from './settings.js';

const sourceV = v.union(v.literal('qr'), v.literal('online'), v.literal('staff'));
const fulfillmentV = v.union(v.literal('dine-in'), v.literal('takeout'));
const statusV = v.union(
	v.literal('draft'),
	v.literal('submitted'),
	v.literal('confirmed'),
	v.literal('preparing'),
	v.literal('ready'),
	v.literal('served'),
	v.literal('completed'),
	v.literal('cancelled')
);

/** Allocate the next per-Prague-day order sequence (resets at local midnight). */
async function nextDailySeq(ctx: MutationCtx, now: number) {
	const dayKey = pragueDayKey(now);
	const row = await ctx.db
		.query('orderSequences')
		.withIndex('by_day', (q) => q.eq('dayKey', dayKey))
		.unique();
	const seq = (row?.lastSeq ?? 0) + 1;
	if (row) await ctx.db.patch(row._id, { lastSeq: seq });
	else await ctx.db.insert('orderSequences', { dayKey, lastSeq: seq });
	return { dayKey, seq };
}

/** Recompute and persist authoritative totals from the order's items. */
async function recomputeTotals(ctx: MutationCtx, orderId: Id<'orders'>) {
	const items = await ctx.db
		.query('orderItems')
		.withIndex('by_order', (q) => q.eq('orderId', orderId))
		.collect();
	const vat = await readVatConfig(ctx);
	const lines: PricedLine[] = items.map((i) => {
		const line: PricedLine = { unitPrice: i.unitPrice as Cents, quantity: i.quantity };
		if (i.addOnPrices && i.addOnPrices.length > 0) line.addOnPrices = i.addOnPrices as Cents[];
		return line;
	});
	const totals = computeTotals(lines, vat);
	await ctx.db.patch(orderId, {
		subtotal: totals.subtotal,
		tax: totals.tax,
		total: totals.total,
		vatRate: vat.rate,
		updatedAt: Date.now(),
	});
	return totals;
}

export const createOrder = mutation({
	args: {
		source: sourceV,
		fulfillment: fulfillmentV,
		tableId: v.optional(v.id('tables')),
		sessionId: v.optional(v.id('tableSessions')),
	},
	handler: async (ctx, args) => {
		const now = Date.now();
		const { dayKey, seq } = await nextDailySeq(ctx, now);
		const vat = await readVatConfig(ctx);
		return ctx.db.insert('orders', {
			orderNumber: `ORD-${seq}`,
			dayKey,
			dailySeq: seq,
			status: 'draft',
			source: args.source,
			fulfillment: args.fulfillment,
			...(args.tableId ? { tableId: args.tableId } : {}),
			...(args.sessionId ? { sessionId: args.sessionId } : {}),
			subtotal: 0,
			tax: 0,
			total: 0,
			vatRate: vat.rate,
			settled: false,
			stateVersion: 0,
			createdAt: now,
			updatedAt: now,
		});
	},
});

export const addItem = mutation({
	args: {
		orderId: v.id('orders'),
		menuItemId: v.id('menuItems'),
		quantity: v.number(),
		selectedOptions: v.optional(v.any()),
		notes: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		const order = await ctx.db.get(args.orderId);
		if (!order) throw new Error('Order not found');
		if (order.status !== 'draft') throw new Error('Can only add items to a draft order');
		const item = await ctx.db.get(args.menuItemId);
		if (!item || !item.isAvailable) throw new Error('Item unavailable');
		if (args.quantity < 1) throw new Error('Quantity must be ≥ 1');

		// Server-authoritative option validation (spec: invalid option rejected).
		const issues = validateSelections(item.optionGroups, args.selectedOptions);
		if (issues.length > 0) {
			throw new Error(`Invalid options: ${issues.map((i) => i.message).join('; ')}`);
		}

		await ctx.db.insert('orderItems', {
			orderId: args.orderId,
			menuItemId: args.menuItemId,
			nameSnapshot: item.name,
			unitPrice: item.price,
			quantity: args.quantity,
			...(args.selectedOptions ? { selectedOptions: args.selectedOptions } : {}),
			effectiveVatRate: item.vatRate ?? order.vatRate,
			lineSubtotal: item.price * args.quantity,
			...(args.notes !== undefined ? { notes: args.notes } : {}),
		});
		return recomputeTotals(ctx, args.orderId);
	},
});

export const submitOrder = mutation({
	args: { orderId: v.id('orders'), expectedVersion: v.number() },
	handler: async (ctx, args) => {
		const order = await ctx.db.get(args.orderId);
		if (!order) throw new Error('Order not found');
		assertVersion(order.stateVersion, args.expectedVersion);
		if (!canTransition(order.status, 'submitted')) {
			throw new Error(`Cannot submit from ${order.status}`);
		}
		const items = await ctx.db
			.query('orderItems')
			.withIndex('by_order', (q) => q.eq('orderId', args.orderId))
			.collect();
		if (items.length === 0) throw new Error('Cannot submit an empty order');
		await recomputeTotals(ctx, args.orderId); // authoritative final price
		await ctx.db.patch(args.orderId, {
			status: 'submitted',
			stateVersion: order.stateVersion + 1,
			updatedAt: Date.now(),
		});
		return { status: 'submitted' as const, stateVersion: order.stateVersion + 1 };
	},
});

export const settleOrder = mutation({
	args: {
		orderId: v.id('orders'),
		settlement: v.union(v.literal('paid'), v.literal('pay-at-counter')),
	},
	handler: async (ctx, args) => {
		const order = await ctx.db.get(args.orderId);
		if (!order) throw new Error('Order not found');
		await ctx.db.patch(args.orderId, {
			settled: true,
			settlement: args.settlement,
			stateVersion: order.stateVersion + 1,
			updatedAt: Date.now(),
		});
		return { settled: true };
	},
});

export const transitionOrder = mutation({
	args: {
		orderId: v.id('orders'),
		to: statusV,
		expectedVersion: v.number(),
		reason: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		const order = await ctx.db.get(args.orderId);
		if (!order) throw new Error('Order not found');
		assertVersion(order.stateVersion, args.expectedVersion);
		validateTransition(order, args.to);
		if (args.to === 'cancelled' && !args.reason) {
			throw new Error('Cancellation requires a reason');
		}
		const now = Date.now();
		await ctx.db.patch(args.orderId, {
			status: args.to,
			stateVersion: order.stateVersion + 1,
			updatedAt: now,
			...(args.to === 'completed' ? { completedAt: now } : {}),
			...(args.to === 'cancelled' && args.reason ? { cancelReason: args.reason } : {}),
		});
		return { status: args.to, stateVersion: order.stateVersion + 1 };
	},
});

export const getOrder = query({
	args: { orderId: v.id('orders') },
	handler: async (ctx, args) => {
		const order = await ctx.db.get(args.orderId);
		if (!order) return null;
		const items = await ctx.db
			.query('orderItems')
			.withIndex('by_order', (q) => q.eq('orderId', args.orderId))
			.collect();
		return { ...order, items };
	},
});

/** Live kitchen board: every order currently in an active column, oldest first. */
export const listBoard = query({
	args: {},
	handler: async (ctx) => {
		const lanes = await Promise.all(
			BOARD_STATUSES.map((status) =>
				ctx.db
					.query('orders')
					.withIndex('by_status', (q) => q.eq('status', status))
					.collect()
			)
		);
		return lanes.flat().sort((a, b) => a.createdAt - b.createdAt);
	},
});

// ── helpers ────────────────────────────────────────────────────────────────

function assertVersion(actual: number, expected: number) {
	if (actual !== expected) {
		throw new Error(
			`Stale write: order is at version ${actual}, caller expected ${expected}. Reload and retry.`
		);
	}
}

/** Mirrors the @fulala/domain order machine guards exactly. */
function validateTransition(
	order: { status: OrderStatus; settled: boolean; fulfillment: 'dine-in' | 'takeout' },
	to: OrderStatus
) {
	if (!canTransition(order.status, to)) {
		throw new Error(`Illegal transition ${order.status} → ${to}`);
	}
	if (to === 'completed') {
		if (!order.settled) throw new Error('Cannot complete an unsettled order');
		// `ready → completed` skips `served` — takeout only (auto-serve).
		if (order.status === 'ready' && order.fulfillment !== 'takeout') {
			throw new Error('Dine-in orders must be served before completion');
		}
	}
}
