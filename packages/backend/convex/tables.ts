/**
 * Tables on the canonical backend.
 *
 * Ported from the proven transitional `apps/web-site/convex/tables.ts`, adapted
 * to the canonical schema:
 *  - The canonical `tables` row carries a stable short `code` (the value embedded
 *    in the QR payload, e.g. 'T-01'). The transitional schema had none, so
 *    `create` derives one when the caller omits it; `update` may set it.
 *  - The order-join statuses mirror the canonical order machine
 *    (terminal = 'completed' | 'cancelled').
 *  - All optional-field patches use conditional spreads (exactOptionalPropertyTypes).
 */

import { v } from 'convex/values';
import { mutation, query } from './_generated/server';

const tableStatusV = v.union(
	v.literal('available'),
	v.literal('occupied'),
	v.literal('reserved'),
	v.literal('cleaning')
);
const tableShapeV = v.union(v.literal('round'), v.literal('square'), v.literal('rectangle'));
const positionV = v.object({
	x: v.number(),
	y: v.number(),
	width: v.number(),
	height: v.number(),
	rotation: v.optional(v.number()),
});

/** Derive a stable short code (used when the caller does not supply one). */
function generateCode(): string {
	return `T-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
}

// ── Queries ──────────────────────────────────────────────────────────────────

export const list = query({
	args: {
		floorId: v.optional(v.id('floorPlans')),
		status: v.optional(tableStatusV),
		activeOnly: v.optional(v.boolean()),
	},
	handler: async (ctx, args) => {
		if (args.floorId) {
			return ctx.db
				.query('tables')
				.withIndex('by_floor', (q) => q.eq('floorId', args.floorId!))
				.collect();
		}
		if (args.status) {
			return ctx.db
				.query('tables')
				.withIndex('by_status', (q) => q.eq('status', args.status!))
				.collect();
		}
		if (args.activeOnly) {
			return ctx.db
				.query('tables')
				.withIndex('by_active', (q) => q.eq('isActive', true))
				.collect();
		}
		return ctx.db.query('tables').collect();
	},
});

export const get = query({
	args: { id: v.id('tables') },
	handler: async (ctx, args) => ctx.db.get(args.id),
});

/** A table plus its active (non-terminal) order, if any. */
export const getWithOrder = query({
	args: { id: v.id('tables') },
	handler: async (ctx, args) => {
		const table = await ctx.db.get(args.id);
		if (!table) return null;

		const activeOrder = await ctx.db
			.query('orders')
			.withIndex('by_table', (q) => q.eq('tableId', args.id))
			.filter((q) =>
				q.and(
					q.neq(q.field('status'), 'completed'),
					q.neq(q.field('status'), 'cancelled')
				)
			)
			.first();

		return { ...table, currentOrder: activeOrder };
	},
});

export const getStats = query({
	args: {},
	handler: async (ctx) => {
		const tables = await ctx.db
			.query('tables')
			.withIndex('by_active', (q) => q.eq('isActive', true))
			.collect();
		return {
			total: tables.length,
			available: tables.filter((t) => t.status === 'available').length,
			occupied: tables.filter((t) => t.status === 'occupied').length,
			reserved: tables.filter((t) => t.status === 'reserved').length,
			cleaning: tables.filter((t) => t.status === 'cleaning').length,
			totalCapacity: tables.reduce((sum, t) => sum + t.capacity, 0),
		};
	},
});

// ── Mutations ────────────────────────────────────────────────────────────────

export const create = mutation({
	args: {
		name: v.string(),
		code: v.optional(v.string()),
		capacity: v.number(),
		shape: tableShapeV,
		position: positionV,
		floorId: v.optional(v.id('floorPlans')),
		accentColor: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		return ctx.db.insert('tables', {
			name: args.name,
			code: args.code ?? generateCode(),
			capacity: args.capacity,
			shape: args.shape,
			status: 'available',
			position: args.position,
			...(args.floorId ? { floorId: args.floorId } : {}),
			...(args.accentColor ? { accentColor: args.accentColor } : {}),
			isActive: true,
		});
	},
});

export const update = mutation({
	args: {
		id: v.id('tables'),
		name: v.optional(v.string()),
		code: v.optional(v.string()),
		capacity: v.optional(v.number()),
		shape: v.optional(tableShapeV),
		position: v.optional(positionV),
		floorId: v.optional(v.id('floorPlans')),
		isActive: v.optional(v.boolean()),
		accentColor: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		const { id, ...u } = args;
		await ctx.db.patch(id, {
			...(u.name !== undefined ? { name: u.name } : {}),
			...(u.code !== undefined ? { code: u.code } : {}),
			...(u.capacity !== undefined ? { capacity: u.capacity } : {}),
			...(u.shape !== undefined ? { shape: u.shape } : {}),
			...(u.position !== undefined ? { position: u.position } : {}),
			...(u.floorId !== undefined ? { floorId: u.floorId } : {}),
			...(u.isActive !== undefined ? { isActive: u.isActive } : {}),
			...(u.accentColor !== undefined ? { accentColor: u.accentColor } : {}),
		});
	},
});

export const setAccentColor = mutation({
	args: { id: v.id('tables'), color: v.union(v.string(), v.null()) },
	handler: async (ctx, args) => {
		await ctx.db.patch(args.id, { accentColor: args.color });
	},
});

export const updateStatus = mutation({
	args: { id: v.id('tables'), status: tableStatusV },
	handler: async (ctx, args) => {
		await ctx.db.patch(args.id, { status: args.status });
	},
});

/** Move a single table (floor-plan editor drag). */
export const updatePosition = mutation({
	args: { id: v.id('tables'), position: positionV },
	handler: async (ctx, args) => {
		await ctx.db.patch(args.id, { position: args.position });
	},
});

/** Persist many table positions at once (floor-plan editor save). */
export const batchUpdatePositions = mutation({
	args: {
		updates: v.array(v.object({ id: v.id('tables'), position: positionV })),
	},
	handler: async (ctx, args) => {
		for (const u of args.updates) {
			await ctx.db.patch(u.id, { position: u.position });
		}
	},
});

export const remove = mutation({
	args: { id: v.id('tables') },
	handler: async (ctx, args) => {
		const activeOrder = await ctx.db
			.query('orders')
			.withIndex('by_table', (q) => q.eq('tableId', args.id))
			.filter((q) =>
				q.and(
					q.neq(q.field('status'), 'completed'),
					q.neq(q.field('status'), 'cancelled')
				)
			)
			.first();
		if (activeOrder) {
			throw new Error('Cannot delete table with active orders');
		}
		await ctx.db.delete(args.id);
	},
});
