/**
 * menuItems.ts — the diff engine that turns "what the live menu says" into
 * "what rows to touch", the idempotent write that applies it, the availability
 * query every ordering channel reads, and the local override mutation.
 *
 * Two layers, kept separate on purpose:
 *   - `diffItems` (this file, pure) takes the current mirror and the incoming
 *     normalized items and returns the four buckets. No DB, no clock — it is a
 *     pure function of its arguments, so the diff is unit-testable in isolation
 *     and the write layer can never "decide" to touch a row the diff didn't flag.
 *   - `applyMenuSync` (Convex mutation, task 3.3) reads the current mirror,
 *     calls `diffItems`, and writes exactly the flagged rows in one transaction.
 *
 * Identity: items are matched by `name` within the mirror. The live menu's name
 * is the natural key — it is what the kitchen calls the dish, it is unique in
 * practice, and it is stable across edits to price or description. The incoming
 * payload is already normalized, so matching is a straight map lookup.
 */

import { mutation, query } from './_generated/server';
import { v } from 'convex/values';
import type { Id } from './_generated/dataModel';
import { requireRole, MANAGER_PLUS, WAITER_PLUS } from './auth';
import {
	normalizeLiveMenu,
	type LiveMenuItem,
	type NormalizedItem,
} from '../src/lib/menu/normalize';

export { normalizeLiveMenu };
export type { LiveMenuItem, NormalizedItem };

/**
 * Translate a normalizer-space patch to schema-space field names before writing.
 * The only mismatch today: the live payload's `allergens` (EU numbers) lands in
 * the schema's `allergenNumbers`. Kept in one place so the diff (normalizer-
 * space) and the write (schema-space) stay decoupled.
 */
const FIELD_MAP: Record<string, string> = { allergens: 'allergenNumbers' };

function toSchemaPatch(patch: Partial<NormalizedItem>): Record<string, unknown> {
	const out: Record<string, unknown> = {};
	for (const [key, value] of Object.entries(patch)) {
		out[FIELD_MAP[key] ?? key] = value;
	}
	return out;
}

/** A row as it lives in the mirror (Convex fields plus the domain fields). */
export interface MenuItemShape {
	_id: Id<'menuItems'>;
	name: string;
	price: number;
	categoryId: Id<'categories'>;
	isAvailable: boolean;
	sortOrder: number;
	description?: string;
	imageUrl?: string;
	nameLocal?: string;
	nameChinese?: string;
	quantity?: string;
	allergenCodes?: string[];
	allergens?: number[];
	dietaryTags?: string[];
	archivedAt?: number;
}

export interface ItemDiff {
	toCreate: NormalizedItem[];
	toUpdate: { id: Id<'menuItems'>; patch: Partial<NormalizedItem> }[];
	toArchive: Id<'menuItems'>[];
	unchanged: number;
}

/**
 * The fields whose change constitutes "the item changed". Identity fields
 * (_id, name) and sync metadata (addedAt, lastModifiedAt, modificationCount)
 * are excluded — they are write-layer concerns, not content.
 */
const CONTENT_KEYS = [
	'price',
	'categoryId',
	'isAvailable',
	'description',
	'imageUrl',
	'nameLocal',
	'nameChinese',
	'quantity',
	'dietaryTags',
	'allergenCodes',
	'allergens',
] as const;

function contentFields(item: Record<string, unknown>): Record<string, unknown> {
	const out: Record<string, unknown> = {};
	for (const key of CONTENT_KEYS) {
		out[key] = item[key];
	}
	return out;
}

function sameContent(a: unknown, b: unknown): boolean {
	return JSON.stringify(contentFields(a as Record<string, unknown>)) === JSON.stringify(contentFields(b as Record<string, unknown>));
}

/**
 * Pure diff. Matches incoming items to the current mirror by `name`.
 *   - name in incoming but not mirror   → toCreate
 *   - name in both, content differs     → toUpdate (id + changed fields)
 *   - name in mirror but not incoming   → toArchive (soft: archivedAt set later)
 *   - name in both, content identical   → unchanged
 *
 * The same incoming payload applied twice yields an empty create/update/archive
 * set the second time — that is what makes the write idempotent.
 */
export function diffItems(
	current: MenuItemShape[],
	incoming: NormalizedItem[]
): ItemDiff {
	const byName = new Map<string, MenuItemShape>();
	for (const row of current) byName.set(row.name, row);

	const toCreate: NormalizedItem[] = [];
	const toUpdate: { id: Id<'menuItems'>; patch: Partial<NormalizedItem> }[] = [];
	let unchanged = 0;

	for (const item of incoming) {
		const existing = byName.get(item.name);
		if (!existing) {
			toCreate.push(item);
			continue;
		}
		byName.delete(item.name);
		if (sameContent(existing, item)) {
			unchanged += 1;
		} else {
			const patch: Partial<NormalizedItem> = {};
			for (const key of CONTENT_KEYS) {
				const e = existing as unknown as Record<string, unknown>;
				const i = item as unknown as Record<string, unknown>;
				if (JSON.stringify(e[key]) !== JSON.stringify(i[key])) {
					(patch as Record<string, unknown>)[key] = i[key];
				}
			}
			toUpdate.push({ id: existing._id, patch });
		}
	}

	// Anything left in byName was in the mirror but not in the live menu → archive.
	const toArchive = [...byName.values()].map((row) => row._id);

	return { toCreate, toUpdate, toArchive, unchanged };
}

export interface SyncSummary {
	created: number;
	updated: number;
	archived: number;
	unchanged: number;
}

/** Cast a raw Convex Doc<'menuItems'> row to our domain shape. */
function rowToShape(row: Record<string, unknown>): MenuItemShape {
	return {
		_id: row._id as Id<'menuItems'>,
		name: row.name as string,
		price: row.price as number,
		categoryId: row.categoryId as Id<'categories'>,
		isAvailable: row.isAvailable as boolean,
		sortOrder: row.sortOrder as number,
		description: row.description as string | undefined,
		imageUrl: row.imageUrl as string | undefined,
		nameLocal: row.nameLocal as string | undefined,
		nameChinese: row.nameChinese as string | undefined,
		quantity: row.quantity as string | undefined,
		allergenCodes: row.allergenCodes as string[] | undefined,
		allergens: row.allergenNumbers as number[] | undefined,
		dietaryTags: row.dietaryTags as string[] | undefined,
		archivedAt: row.archivedAt as number | undefined,
	};
}

/**
 * Idempotent write: read the current mirror, diff it against the incoming
 * normalized items, and apply exactly the flagged changes in one transaction.
 *
 * Idempotency property: calling this twice with the same incoming payload yields
 * a no-op the second time (the diff is empty). The `unchanged` count reports
 * rows the live menu still carries but that needed no write.
 *
 * Auth: manager-plus, matching the other menu mutations. The live menu is the
 * authoritative source, but the sync endpoint itself is an operator action.
 */
export const applyMenuSync = mutation({
	args: {
		token: v.optional(v.string()),
		items: v.array(
			v.object({
				name: v.string(),
				price: v.number(),
				categoryId: v.string(),
				isAvailable: v.boolean(),
				sortOrder: v.number(),
				description: v.optional(v.string()),
				imageUrl: v.optional(v.string()),
				nameLocal: v.optional(v.string()),
				nameChinese: v.optional(v.string()),
				quantity: v.optional(v.string()),
				allergenCodes: v.optional(v.array(v.string())),
				allergens: v.optional(v.array(v.number())),
				dietaryTags: v.optional(v.array(v.string())),
			})
		),
	},
	handler: async (ctx, args) => {
		// Auth is conditional: a manual/admin trigger passes a token (enforces
		// MANAGER_PLUS); the cron/system trigger passes none and is trusted as the
		// platform itself. This keeps the sync the only sanctioned write path while
		// letting it run unattended.
		if (args.token !== undefined) {
			await requireRole(ctx, args.token, MANAGER_PLUS);
		}

		const currentRaw = await ctx.db.query('menuItems').collect();
		const current = currentRaw.map((row) => rowToShape(row as unknown as Record<string, unknown>));

		const diff = diffItems(current, args.items as NormalizedItem[]);

		const now = Date.now();

		// Create: new items from the live menu.
		for (const item of diff.toCreate) {
			const { name, ...rest } = item;
			await ctx.db.insert('menuItems', {
				name,
				...toSchemaPatch(rest),
				addedAt: now,
				lastModifiedAt: now,
				modificationCount: 0,
			} as any);
		}

		// Update: patch only the changed fields, bump audit metadata. If the item
		// was archived (archivedAt set) and the live menu now carries it again,
		// the incoming isAvailable=true triggers an update — but we must also
		// CLEAR archivedAt or the item stays unsellable (isAvailableFromMirror
		// requires archivedAt == null). Convex patch can't clear an optional field,
		// so that case uses replace with the field deleted.
		for (const { id, patch } of diff.toUpdate) {
			const schemaPatch = toSchemaPatch(patch);
			const existing = await ctx.db.get(id);
			const reactivating = existing?.archivedAt != null && patch.isAvailable === true;
			if (reactivating) {
				const { _id, _creationTime, ...cleared } = existing as Record<string, unknown>;
				delete (cleared as { archivedAt?: unknown }).archivedAt;
				const base = { ...cleared, ...schemaPatch, lastModifiedAt: now };
				await ctx.db.replace(id, base as any);
			} else {
				await ctx.db.patch(id, { ...schemaPatch, lastModifiedAt: now });
			}
		}

		// Archive: soft-delete by setting archivedAt (never hard-delete — order
		// history references these rows). Only set it once: skip already-archived.
		for (const id of diff.toArchive) {
			const existing = await ctx.db.get(id);
			if (existing && existing.archivedAt === undefined) {
				await ctx.db.patch(id, {
					isAvailable: false,
					archivedAt: now,
					lastModifiedAt: now,
				});
			}
		}

		// Auto-clear overrides: an item the live menu now reports available had
		// any active local "force unavailable" override cleared. The clearing is
		// written to the audit log, not a silent drop (task 5.3). We clear
		// overrides for items that are available in the incoming payload and not
		// being archived this run.
		const incomingByName = new Map(args.items.map((i) => [i.name, i]));
		const reactivatedNames = new Set<string>();
		for (const [name, row] of currentRaw.map((r) => [r.name, r] as const)) {
			const incoming = incomingByName.get(name);
			if (!incoming) continue; // archived this run — leave any override untouched
			if (incoming.isAvailable && diff.toArchive.includes(row._id) === false) {
				const active = await ctx.db
					.query('menuItemOverrides')
					.withIndex('by_item', (q) => q.eq('menuItemId', row._id))
					.collect();
				for (const o of active) {
					if (o.clearedAt === undefined && o.available === false) {
						await ctx.db.patch(o._id, { clearedAt: now, clearedBySyncAt: now });
						reactivatedNames.add(name);
					}
				}
			}
		}

		if (reactivatedNames.size > 0) {
			await ctx.db.insert('menuSyncLog', {
				status: 'succeeded',
				itemCount: 0,
				created: 0,
				updated: 0,
				archived: 0,
				attemptCount: 0,
				durationMs: 0,
				syncedAt: now,
				error: `auto-cleared overrides for: ${[...reactivatedNames].join(', ')}`,
			});
		}

		return {
			created: diff.toCreate.length,
			updated: diff.toUpdate.length,
			archived: diff.toArchive.length,
			unchanged: diff.unchanged,
		} satisfies SyncSummary;
	},
});

/**
 * The single availability query every ordering channel reads (task 4.1).
 *
 * Returns the items that are sellable right now: available AND not archived in
 * the mirror, AND not forced unavailable by an active local override. This is
 * the only place availability is computed from the two axes, so QR dine-in,
 * preorder, delivery, and retail all see the same answer.
 */
export const availableItems = query({
	args: {},
	handler: async (ctx) => {
		const items = await ctx.db.query('menuItems').collect();
		const overrides = await ctx.db.query('menuItemOverrides').collect();

		// Index active (not cleared) overrides by item id.
		const activeByItem = new Map<string, typeof overrides>();
		for (const o of overrides) {
			if (o.clearedAt !== undefined) continue;
			const key = o.menuItemId;
			const list = activeByItem.get(key) ?? [];
			list.push(o);
			activeByItem.set(key, list);
		}

		// Import lazily to avoid a cycle at module-init time; both are pure.
		const { isAvailableFromMirror } = await import('../src/lib/domain/menuItem');

		return items
			.filter((item) => {
				if (!isAvailableFromMirror(item)) return false;
				const active = activeByItem.get(item._id) ?? [];
				return !active.some((o) => o.available === false);
			})
			.sort((a, b) => a.sortOrder - b.sortOrder);
	},
});

/**
 * Local availability override (task 5.1). A staff member marks an item
 * unavailable (or re-enables it) locally without waiting for a sync. Records who
 * and why. Waiter-plus: the kitchen and waitstaff are the ones who run out of
 * things, so they get to override; managers and owners too.
 *
 * If an active override already exists for the item, it is patched in place so
 * the audit trail is continuous rather than stacked.
 */
export const overrideAvailability = mutation({
	args: {
		token: v.optional(v.string()),
		itemId: v.id('menuItems'),
		available: v.boolean(),
		reason: v.string(),
	},
	handler: async (ctx, args) => {
		const user = await requireRole(ctx, args.token, WAITER_PLUS);

		const now = Date.now();
		const existing = await ctx.db
			.query('menuItemOverrides')
			.withIndex('by_item', (q) => q.eq('menuItemId', args.itemId))
			.collect();
		const active = existing.find((o) => o.clearedAt === undefined);

		if (active) {
			await ctx.db.patch(active._id, {
				available: args.available,
				reason: args.reason,
				userId: user._id,
				createdAt: now,
			});
			return active._id;
		}

		return await ctx.db.insert('menuItemOverrides', {
			menuItemId: args.itemId,
			available: args.available,
			reason: args.reason,
			userId: user._id,
			createdAt: now,
		});
	},
});

/**
 * Active overrides for the admin sync dashboard (task 6.2). Returns each
 * override that has not been cleared, joined with the item name and the staff
 * member's name so the surface can show who/why without a client-side join.
 */
export const activeOverrides = query({
	args: {},
	handler: async (ctx) => {
		const overrides = await ctx.db
			.query('menuItemOverrides')
			.collect();
		const active = overrides.filter((o) => o.clearedAt === undefined);

		const results = await Promise.all(
			active.map(async (o) => {
				const item = await ctx.db.get(o.menuItemId);
				const user = await ctx.db.get(o.userId);
				return {
					_id: o._id,
					menuItemId: o.menuItemId,
					itemName: item?.name ?? null,
					available: o.available,
					reason: o.reason,
					userId: o.userId,
					userName: user?.name ?? null,
					createdAt: o.createdAt,
				};
			})
		);

		return results.sort((a, b) => b.createdAt - a.createdAt);
	},
});
