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
	pragueUtcOffsetHours,
	validateSelections,
	BOARD_STATUSES,
	DAY_MS,
	type Cents,
	type OrderStatus,
	type PricedLine,
} from '@fulala/domain';
import { mutation, query, type MutationCtx } from './_generated/server';
import type { Id } from './_generated/dataModel';
import { readVatConfig, readOpeningHours } from './settings.js';

const HOUR_MS = 3_600_000;

function isWithinOpeningHours(timestampMs: number, hours: any): boolean {
	const offset = pragueUtcOffsetHours(timestampMs);
	const local = new Date(timestampMs + offset * HOUR_MS);
	const days = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;
	const dayName = days[local.getUTCDay()]!; // getUTCDay() is always 0-6 → tuple index is safe
	const intervals = hours[dayName];
	if (!intervals || intervals.length === 0) return false;

	const currentMinutes = local.getUTCHours() * 60 + local.getUTCMinutes();

	for (const interval of intervals) {
		const [openH, openM] = interval.open.split(':').map(Number);
		const [closeH, closeM] = interval.close.split(':').map(Number);
		const openMinutes = openH! * 60 + openM!;
		const closeMinutes = closeH! * 60 + closeM!;
		if (currentMinutes >= openMinutes && currentMinutes < closeMinutes) return true;
	}
	return false;
}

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

		// Dine-in is bound to an ACTIVE table session (spec: table-sessions). This is
		// the gate that scopes a guest's order to exactly one table and refuses
		// ordering against an idle/closed/absent session.
		let tableId = args.tableId;
		if (args.fulfillment === 'dine-in') {
			if (!args.sessionId) throw new Error('Dine-in order requires an active table session');
			const session = await ctx.db.get(args.sessionId);
			if (!session || session.status !== 'active') {
				throw new Error('Dine-in order requires an active table session');
			}
			tableId = session.tableId; // attribute items to the session's table only
		}

		const { dayKey, seq } = await nextDailySeq(ctx, now);
		const vat = await readVatConfig(ctx);
		return ctx.db.insert('orders', {
			orderNumber: `ORD-${seq}`,
			dayKey,
			dailySeq: seq,
			status: 'draft',
			source: args.source,
			fulfillment: args.fulfillment,
			...(tableId ? { tableId } : {}),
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

/**
 * Single-shot self-order: create a draft, append every cart line
 * server-authoritatively (price + option validation pulled from the DB, never
 * trusted from the client), recompute totals against the one VAT source, and
 * submit — all in ONE transaction. This is the convenience surface a QR/web
 * customer calls once at checkout; staff/native flows can still drive the
 * granular createOrder → addItem → submitOrder path when they need a live cart.
 */
export const placeOrder = mutation({
	args: {
		source: v.optional(sourceV),
		fulfillment: v.optional(fulfillmentV),
		tableId: v.optional(v.id('tables')),
		sessionId: v.optional(v.id('tableSessions')),
		items: v.array(
			v.object({
				menuItemId: v.id('menuItems'),
				quantity: v.number(),
				selectedOptions: v.optional(v.any()),
				notes: v.optional(v.string()),
			})
		),
		customerName: v.optional(v.string()),
		customerPhone: v.optional(v.string()),
		notes: v.optional(v.string()),
		/** Pre-order pickup time (epoch ms). Omit for ASAP. */
		scheduledFor: v.optional(v.number()),
	},
	handler: async (ctx, args) => {
		if (args.items.length === 0) throw new Error('Cannot place an empty order');
		const now = Date.now();

		// Pre-order lead-time guard. Opening-hours validation is a Gemini task
		// (needs a settings `opening-hours` key); 15-min lead is enforced here so
		// the surface can never accept an un-fulfillable "in 2 minutes" pre-order.
		const LEAD_MS = 15 * 60_000;
		if (args.scheduledFor !== undefined && args.scheduledFor < now + LEAD_MS) {
			throw new Error('Pre-order must be at least 15 minutes ahead');
		}

		const source = args.source ?? 'qr';
		const fulfillment = args.fulfillment ?? 'dine-in';

		// Opening hours guard. Only enforce for orders that aren't already in the
		// room: online orders and ANY scheduled pre-order must land inside open
		// hours. An in-venue ASAP order (QR/staff, no scheduledFor) means a guest
		// is physically seated on a session staff opened — the venue is open by
		// definition, so we don't reject it just because it's past closing on the
		// clock (e.g. late-night service or a clock-skewed test).
		const isPreOrder = args.scheduledFor !== undefined;
		const isInVenueAsap = !isPreOrder && source !== 'online';
		if (!isInVenueAsap) {
			const hours = await readOpeningHours(ctx);
			const targetTime = args.scheduledFor ?? now;
			if (!isWithinOpeningHours(targetTime, hours)) {
				throw new Error('Restaurant is closed at the requested time');
			}
		}

		// Best-effort table binding: a live session pins the order to its table.
		// Unlike createOrder, placeOrder tolerates a dine-in order without a live
		// session (walk-up / manual table entry) so the public surface never 500s
		// on a stale QR — the table link is attributed when we can prove it.
		let tableId = args.tableId;
		if (args.sessionId) {
			const session = await ctx.db.get(args.sessionId);
			if (session && session.status === 'active') tableId = session.tableId;
		}

		const { dayKey, seq } = await nextDailySeq(ctx, now);
		const vat = await readVatConfig(ctx);
		const orderNumber = `ORD-${seq}`;
		const orderId = await ctx.db.insert('orders', {
			orderNumber,
			dayKey,
			dailySeq: seq,
			status: 'draft',
			source,
			fulfillment,
			...(tableId ? { tableId } : {}),
			...(args.sessionId ? { sessionId: args.sessionId } : {}),
			subtotal: 0,
			tax: 0,
			total: 0,
			vatRate: vat.rate,
			settled: false,
			stateVersion: 0,
			...(args.customerName ? { customerName: args.customerName } : {}),
			...(args.customerPhone ? { customerPhone: args.customerPhone } : {}),
			...(args.notes ? { notes: args.notes } : {}),
			...(args.scheduledFor !== undefined ? { scheduledFor: args.scheduledFor } : {}),
			createdAt: now,
			updatedAt: now,
		});

		for (const line of args.items) {
			const item = await ctx.db.get(line.menuItemId);
			if (!item || !item.isAvailable) throw new Error('Item unavailable');
			if (line.quantity < 1) throw new Error('Quantity must be ≥ 1');
			const issues = validateSelections(item.optionGroups, line.selectedOptions);
			if (issues.length > 0) {
				throw new Error(`Invalid options: ${issues.map((i) => i.message).join('; ')}`);
			}
			await ctx.db.insert('orderItems', {
				orderId,
				menuItemId: line.menuItemId,
				nameSnapshot: item.name,
				unitPrice: item.price,
				quantity: line.quantity,
				...(line.selectedOptions ? { selectedOptions: line.selectedOptions } : {}),
				effectiveVatRate: item.vatRate ?? vat.rate,
				lineSubtotal: item.price * line.quantity,
				...(line.notes !== undefined ? { notes: line.notes } : {}),
			});
		}

		const totals = await recomputeTotals(ctx, orderId);
		// Promote draft → submitted (the customer has committed the cart).
		await ctx.db.patch(orderId, {
			status: 'submitted',
			stateVersion: 1,
			updatedAt: Date.now(),
		});
		return { orderId, orderNumber, total: totals.total };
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

/**
 * Mark an order settled. **Internal** — the public settlement surface lives in
 * `payments.ts` (`capturePayment` for pay-via-QR, `recordCounterPayment` for
 * staff confirming a counter payment). Settlement is no longer a bare public
 * shortcut: completion stays gated on this flag, but the flag is only ever set
 * by a real (stubbed) capture or an explicit staff counter-payment.
 */
export async function applySettlement(
	ctx: MutationCtx,
	orderId: Id<'orders'>,
	settlement: 'paid' | 'pay-at-counter'
) {
	const order = await ctx.db.get(orderId);
	if (!order) throw new Error('Order not found');
	await ctx.db.patch(orderId, {
		settled: true,
		settlement,
		stateVersion: order.stateVersion + 1,
		updatedAt: Date.now(),
	});
	return { settled: true };
}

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

/**
 * The Pass — live service board. Every active (not completed/cancelled) order
 * with its line items + table name, oldest first. Each station view filters
 * this single reactive stream to the statuses it owns, so one Convex
 * subscription feeds the whole brigade and every tap propagates instantly.
 *
 * Extends BOARD_STATUSES with `served` so a floor/runner station can close out
 * dine-in orders (served → completed).
 */
const SERVICE_STATUSES = ['submitted', 'confirmed', 'preparing', 'ready', 'served'] as const;

export const serviceBoard = query({
	args: {},
	handler: async (ctx) => {
		const lanes = await Promise.all(
			SERVICE_STATUSES.map((status) =>
				ctx.db
					.query('orders')
					.withIndex('by_status', (q) => q.eq('status', status))
					.collect()
			)
		);
		const orders = lanes.flat().sort((a, b) => a.createdAt - b.createdAt);
		return Promise.all(
			orders.map(async (order) => {
				const items = await ctx.db
					.query('orderItems')
					.withIndex('by_order', (q) => q.eq('orderId', order._id))
					.collect();
				let tableName: string | null = null;
				if (order.tableId) {
					const table = await ctx.db.get(order.tableId);
					tableName = table?.name ?? null;
				}
				return { ...order, items, tableName };
			})
		);
	},
});

/**
 * Header stats for the staff board: today's volume + revenue and the per-status
 * badge counts. Full-collect is fine at restaurant-day scale (tens–hundreds of
 * rows); revisit with a by_day index if a single day ever grows unbounded.
 */
export const getStats = query({
	args: {},
	handler: async (ctx) => {
		const today = pragueDayKey(Date.now());
		const all = await ctx.db.query('orders').collect();
		const todays = all.filter((o) => o.dayKey === today);
		const byStatus: Record<string, number> = {};
		for (const status of BOARD_STATUSES) byStatus[status] = 0;
		let active = 0;
		for (const o of all) {
			if ((BOARD_STATUSES as readonly string[]).includes(o.status)) {
				byStatus[o.status] = (byStatus[o.status] ?? 0) + 1;
				active += 1;
			}
		}
		const completedToday = todays.filter((o) => o.status === 'completed');
		const revenueToday = completedToday.reduce((sum, o) => sum + o.total, 0);
		return {
			todayCount: todays.length,
			activeCount: active,
			completedCount: completedToday.length,
			revenueToday, // haléř (Cents)
			byStatus,
		};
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
