/**
 * Floor plans on the canonical backend.
 *
 * Ported from the proven transitional `apps/web-site/convex/floorPlans.ts`,
 * adapted to the canonical schema:
 *  - Background image is a `media` row reference (`backgroundMediaId`), not a raw
 *    `_storage` id. The resolvable URL is derived on read from the `media` row's
 *    `storageId` (same principle as the rest of the canonical image registry).
 *  - The canonical `tables.by_floor` index is `['floorId', 'name']`; queries that
 *    only constrain `floorId` still use it (the leading field is enough).
 *  - The order-join in `getActive` mirrors the canonical order machine statuses
 *    (terminal = 'completed' | 'cancelled').
 *  - `tables` rows require a stable `code`; `duplicate` derives a fresh code per
 *    copied table so the unique QR payload code is never shared across rows.
 */

import { v } from 'convex/values';
import { mutation, query, type QueryCtx } from './_generated/server';
import type { Id } from './_generated/dataModel';

/** Resolve the signed URL for a floor plan's background, via its `media` row. */
async function backgroundUrlFor(
	ctx: QueryCtx,
	mediaId: Id<'media'> | undefined
): Promise<string | null> {
	if (!mediaId) return null;
	const media = await ctx.db.get(mediaId);
	if (!media) return null;
	return ctx.storage.getUrl(media.storageId);
}

// ── Queries ──────────────────────────────────────────────────────────────────

/** List all floor plans, each enriched with its table count and background URL. */
export const list = query({
	args: { activeOnly: v.optional(v.boolean()) },
	handler: async (ctx, args) => {
		const floorPlans = args.activeOnly
			? await ctx.db
					.query('floorPlans')
					.withIndex('by_active', (q) => q.eq('isActive', true))
					.collect()
			: await ctx.db.query('floorPlans').collect();

		return Promise.all(
			floorPlans.map(async (fp) => {
				const tables = await ctx.db
					.query('tables')
					.withIndex('by_floor', (q) => q.eq('floorId', fp._id))
					.collect();
				return {
					...fp,
					tableCount: tables.length,
					backgroundUrl: await backgroundUrlFor(ctx, fp.backgroundMediaId),
				};
			})
		);
	},
});

/** Get a single floor plan with its tables and background URL. */
export const get = query({
	args: { id: v.id('floorPlans') },
	handler: async (ctx, args) => {
		const floorPlan = await ctx.db.get(args.id);
		if (!floorPlan) return null;

		const tables = await ctx.db
			.query('tables')
			.withIndex('by_floor', (q) => q.eq('floorId', args.id))
			.collect();

		return {
			...floorPlan,
			tables,
			backgroundUrl: await backgroundUrlFor(ctx, floorPlan.backgroundMediaId),
		};
	},
});

/** Get the active floor plan, its tables, and the current order on occupied tables. */
export const getActive = query({
	args: {},
	handler: async (ctx) => {
		const floorPlan = await ctx.db
			.query('floorPlans')
			.withIndex('by_active', (q) => q.eq('isActive', true))
			.first();
		if (!floorPlan) return null;

		const tables = await ctx.db
			.query('tables')
			.withIndex('by_floor', (q) => q.eq('floorId', floorPlan._id))
			.collect();

		const tablesWithOrders = await Promise.all(
			tables.map(async (table) => {
				if (table.status === 'occupied') {
					const order = await ctx.db
						.query('orders')
						.withIndex('by_table', (q) => q.eq('tableId', table._id))
						.filter((q) =>
							q.and(
								q.neq(q.field('status'), 'completed'),
								q.neq(q.field('status'), 'cancelled')
							)
						)
						.first();
					return { ...table, currentOrder: order };
				}
				return { ...table, currentOrder: null };
			})
		);

		return {
			...floorPlan,
			tables: tablesWithOrders,
			backgroundUrl: await backgroundUrlFor(ctx, floorPlan.backgroundMediaId),
		};
	},
});

/**
 * Editor query: a specific floor's tables enriched with their active order
 * (same shape as `getActive`). Falls back to the active floor when `floorId`
 * is omitted, so the floor-plan editor renders before a floor is selected.
 */
export const getFloorWithOrders = query({
	args: { floorId: v.optional(v.id('floorPlans')) },
	handler: async (ctx, args) => {
		const floorPlan = args.floorId
			? await ctx.db.get(args.floorId)
			: await ctx.db
					.query('floorPlans')
					.withIndex('by_active', (q) => q.eq('isActive', true))
					.first();
		if (!floorPlan) return null;

		const tables = await ctx.db
			.query('tables')
			.withIndex('by_floor', (q) => q.eq('floorId', floorPlan._id))
			.collect();

		const tablesWithOrders = await Promise.all(
			tables.map(async (table) => {
				if (table.status === 'occupied') {
					const order = await ctx.db
						.query('orders')
						.withIndex('by_table', (q) => q.eq('tableId', table._id))
						.filter((q) =>
							q.and(
								q.neq(q.field('status'), 'completed'),
								q.neq(q.field('status'), 'cancelled')
							)
						)
						.first();
					return { ...table, currentOrder: order };
				}
				return { ...table, currentOrder: null };
			})
		);

		return {
			...floorPlan,
			tables: tablesWithOrders,
			backgroundUrl: await backgroundUrlFor(ctx, floorPlan.backgroundMediaId),
		};
	},
});

// ── Mutations ────────────────────────────────────────────────────────────────

export const create = mutation({
	args: {
		name: v.string(),
		width: v.number(),
		height: v.number(),
		backgroundMediaId: v.optional(v.id('media')),
	},
	handler: async (ctx, args) => {
		const now = Date.now();
		return ctx.db.insert('floorPlans', {
			name: args.name,
			width: args.width,
			height: args.height,
			...(args.backgroundMediaId ? { backgroundMediaId: args.backgroundMediaId } : {}),
			isActive: false,
			createdAt: now,
			updatedAt: now,
		});
	},
});

export const update = mutation({
	args: {
		id: v.id('floorPlans'),
		name: v.optional(v.string()),
		width: v.optional(v.number()),
		height: v.optional(v.number()),
		backgroundMediaId: v.optional(v.id('media')),
	},
	handler: async (ctx, args) => {
		const { id, ...updates } = args;
		await ctx.db.patch(id, {
			...(updates.name !== undefined ? { name: updates.name } : {}),
			...(updates.width !== undefined ? { width: updates.width } : {}),
			...(updates.height !== undefined ? { height: updates.height } : {}),
			...(updates.backgroundMediaId !== undefined
				? { backgroundMediaId: updates.backgroundMediaId }
				: {}),
			updatedAt: Date.now(),
		});
	},
});

/** Make exactly one floor plan active (deactivates any others). */
export const setActive = mutation({
	args: { id: v.id('floorPlans') },
	handler: async (ctx, args) => {
		const allPlans = await ctx.db.query('floorPlans').collect();
		for (const plan of allPlans) {
			if (plan._id !== args.id && plan.isActive) {
				await ctx.db.patch(plan._id, { isActive: false });
			}
		}
		await ctx.db.patch(args.id, { isActive: true, updatedAt: Date.now() });
	},
});

export const remove = mutation({
	args: { id: v.id('floorPlans') },
	handler: async (ctx, args) => {
		const tables = await ctx.db
			.query('tables')
			.withIndex('by_floor', (q) => q.eq('floorId', args.id))
			.collect();
		if (tables.length > 0) {
			throw new Error(
				`Cannot delete floor plan with ${tables.length} tables. Remove tables first.`
			);
		}
		await ctx.db.delete(args.id);
	},
});

/** Attach a `media` row as the floor plan's background. */
export const setBackgroundImage = mutation({
	args: { id: v.id('floorPlans'), mediaId: v.id('media') },
	handler: async (ctx, args) => {
		await ctx.db.patch(args.id, {
			backgroundMediaId: args.mediaId,
			updatedAt: Date.now(),
		});
	},
});

/** Detach (and delete) the floor plan's background media + underlying blob. */
export const removeBackgroundImage = mutation({
	args: { id: v.id('floorPlans') },
	handler: async (ctx, args) => {
		const floorPlan = await ctx.db.get(args.id);
		if (floorPlan?.backgroundMediaId) {
			const media = await ctx.db.get(floorPlan.backgroundMediaId);
			if (media) {
				await ctx.storage.delete(media.storageId);
				await ctx.db.delete(media._id);
			}
		}
		// Clear the reference (cannot patch a field to undefined under
		// exactOptionalPropertyTypes; use db.replace-free field removal pattern).
		const fp = await ctx.db.get(args.id);
		if (fp) {
			const { backgroundMediaId: _drop, _id, _creationTime, ...rest } = fp;
			await ctx.db.replace(args.id, { ...rest, updatedAt: Date.now() });
		}
	},
});

/** Upload helper — clients POST the blob, then register it as a `media` row. */
export const generateUploadUrl = mutation({
	args: {},
	handler: async (ctx) => ctx.storage.generateUploadUrl(),
});

/** Deep-copy a floor plan and all of its tables (fresh codes, available status). */
export const duplicate = mutation({
	args: { id: v.id('floorPlans') },
	handler: async (ctx, args) => {
		const original = await ctx.db.get(args.id);
		if (!original) throw new Error('Floor plan not found');

		const now = Date.now();
		const newFloorId = await ctx.db.insert('floorPlans', {
			name: `${original.name} (Copy)`,
			width: original.width,
			height: original.height,
			...(original.backgroundMediaId
				? { backgroundMediaId: original.backgroundMediaId }
				: {}),
			isActive: false,
			createdAt: now,
			updatedAt: now,
		});

		const tables = await ctx.db
			.query('tables')
			.withIndex('by_floor', (q) => q.eq('floorId', args.id))
			.collect();

		for (const table of tables) {
			const random = Math.random().toString(36).substring(2, 8).toUpperCase();
			await ctx.db.insert('tables', {
				name: table.name,
				code: `${table.code}-${random}`,
				capacity: table.capacity,
				shape: table.shape,
				status: 'available',
				position: table.position,
				floorId: newFloorId,
				isActive: table.isActive,
			});
		}

		return newFloorId;
	},
});
