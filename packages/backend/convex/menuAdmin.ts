/**
 * Menu write surface + provenance recorder.
 *
 * Every mutation that changes a menu item also appends an immutable row to
 * `menuItemRevisions` (see schema). That table is the audit log: one snapshot
 * per change, never updated or deleted. A "restore" re-applies an old snapshot
 * AND writes a new `restored` revision — so the history is tamper-evident and
 * you can always answer "what did this item look like on day X, and who
 * changed it?".
 *
 * Why snapshots (full state) instead of diffs? A diff chain forces you to
 * replay from the beginning to reconstruct any version, and a single corrupt
 * link breaks everything after it. Storing the COMPLETE item state per revision
 * makes every point in history independently renderable — true time-travel —
 * at the cost of some duplication, which is cheap for small menu rows.
 *
 * Keep `menu.ts` for reads; this module owns writes so the two concerns stay
 * separable and independently testable.
 */

import { v } from 'convex/values';
import { mutation } from './_generated/server';
import type { Id } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';

/** The persistable menu-item fields we snapshot into a revision. System fields
 *  (`_id`, `_creationTime`) are intentionally excluded — a snapshot is the
 *  *content*, not the storage envelope. */
const SNAPSHOT_KEYS = [
	'name',
	'nameLocal',
	'nameChinese',
	'description',
	'price',
	'categoryId',
	'isAvailable',
	'sortOrder',
	'mediaId',
	'imageUrl',
	'itemCode',
	'allergenNumbers',
	'dietaryTags',
	'priceTiers',
	'optionGroups',
	'vatRate',
] as const;

type Snapshot = Record<string, unknown>;

/** Extract just the content fields from a menu-item doc. */
function pickSnapshot(item: Record<string, unknown>): Snapshot {
	const out: Snapshot = {};
	for (const key of SNAPSHOT_KEYS) {
		if (item[key] !== undefined) out[key] = item[key];
	}
	return out;
}

/** Keys whose value differs between two snapshots (deep-compared via JSON so
 *  arrays/objects like priceTiers are handled). Drives the field-level diff UI. */
function diffKeys(prev: Snapshot | null, next: Snapshot): string[] {
	const changed: string[] = [];
	for (const key of SNAPSHOT_KEYS) {
		const a = prev ? prev[key] : undefined;
		const b = next[key];
		if (JSON.stringify(a) !== JSON.stringify(b)) changed.push(key);
	}
	return changed;
}

/**
 * Append one revision row. Computes the next monotonic revision number for the
 * item and the changed-field set vs the previous revision. This is the single
 * choke point through which all provenance flows — every write below calls it.
 */
async function recordRevision(
	ctx: MutationCtx,
	menuItemId: Id<'menuItems'>,
	changeType: 'created' | 'updated' | 'deleted' | 'restored',
	nextSnapshot: Snapshot,
	opts: {
		editor?: string | undefined;
		note?: string | undefined;
		restoredFrom?: number | undefined;
	} = {}
): Promise<number> {
	const last = await ctx.db
		.query('menuItemRevisions')
		.withIndex('by_item', (q) => q.eq('menuItemId', menuItemId))
		.order('desc')
		.first();

	const revision = (last?.revision ?? 0) + 1;
	const prevSnapshot = (last?.snapshot ?? null) as Snapshot | null;

	await ctx.db.insert('menuItemRevisions', {
		menuItemId,
		revision,
		changeType,
		snapshot: nextSnapshot,
		changedFields: diffKeys(prevSnapshot, nextSnapshot),
		editor: opts.editor ?? 'admin',
		...(opts.note ? { note: opts.note } : {}),
		...(opts.restoredFrom !== undefined ? { restoredFrom: opts.restoredFrom } : {}),
		createdAt: Date.now(),
	});

	return revision;
}

// ── Editable fields ─────────────────────────────────────────────────────────
// Shared validators. `create` requires the essentials; `update` makes all
// optional (patch semantics). optionGroups/priceTiers pass through as-is.
const priceTier = v.object({ quantity: v.string(), price: v.number() });

const editableFields = {
	name: v.optional(v.string()),
	nameLocal: v.optional(v.string()),
	nameChinese: v.optional(v.string()),
	description: v.optional(v.string()),
	price: v.optional(v.number()),
	categoryId: v.optional(v.id('categories')),
	isAvailable: v.optional(v.boolean()),
	sortOrder: v.optional(v.number()),
	itemCode: v.optional(v.string()),
	allergenNumbers: v.optional(v.array(v.number())),
	dietaryTags: v.optional(v.array(v.string())),
	priceTiers: v.optional(v.array(priceTier)),
	vatRate: v.optional(v.number()),
};

/** Create a new menu item and seed its history with a `created` revision. */
export const createMenuItem = mutation({
	args: {
		name: v.string(),
		price: v.number(),
		categoryId: v.id('categories'),
		nameLocal: v.optional(v.string()),
		nameChinese: v.optional(v.string()),
		description: v.optional(v.string()),
		isAvailable: v.optional(v.boolean()),
		sortOrder: v.optional(v.number()),
		itemCode: v.optional(v.string()),
		allergenNumbers: v.optional(v.array(v.number())),
		dietaryTags: v.optional(v.array(v.string())),
		priceTiers: v.optional(v.array(priceTier)),
		vatRate: v.optional(v.number()),
		editor: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		const { editor, ...fields } = args;
		const id = await ctx.db.insert('menuItems', {
			name: fields.name,
			price: fields.price,
			categoryId: fields.categoryId,
			isAvailable: fields.isAvailable ?? true,
			sortOrder: fields.sortOrder ?? 0,
			...(fields.nameLocal !== undefined ? { nameLocal: fields.nameLocal } : {}),
			...(fields.nameChinese !== undefined ? { nameChinese: fields.nameChinese } : {}),
			...(fields.description !== undefined ? { description: fields.description } : {}),
			...(fields.itemCode !== undefined ? { itemCode: fields.itemCode } : {}),
			...(fields.allergenNumbers !== undefined ? { allergenNumbers: fields.allergenNumbers } : {}),
			...(fields.dietaryTags !== undefined ? { dietaryTags: fields.dietaryTags } : {}),
			...(fields.priceTiers !== undefined ? { priceTiers: fields.priceTiers } : {}),
			...(fields.vatRate !== undefined ? { vatRate: fields.vatRate } : {}),
		});
		const created = await ctx.db.get(id);
		await recordRevision(ctx, id, 'created', pickSnapshot(created!), { editor });
		return id;
	},
});

/** Patch an existing item; record an `updated` revision with the changed fields. */
export const updateMenuItem = mutation({
	args: {
		id: v.id('menuItems'),
		editor: v.optional(v.string()),
		...editableFields,
	},
	handler: async (ctx, args) => {
		const { id, editor, ...patch } = args;
		const before = await ctx.db.get(id);
		if (!before) throw new Error('Menu item not found');

		// Only patch keys that were actually provided (undefined = leave alone).
		const clean: Record<string, unknown> = {};
		for (const [k, val] of Object.entries(patch)) {
			if (val !== undefined) clean[k] = val;
		}
		await ctx.db.patch(id, clean);

		const after = await ctx.db.get(id);
		const revision = await recordRevision(ctx, id, 'updated', pickSnapshot(after!), { editor });
		return { revision };
	},
});

/** Flip availability (the most common one-tap edit). Recorded like any change. */
export const toggleAvailability = mutation({
	args: { id: v.id('menuItems'), editor: v.optional(v.string()) },
	handler: async (ctx, args) => {
		const item = await ctx.db.get(args.id);
		if (!item) throw new Error('Menu item not found');
		const isAvailable = !item.isAvailable;
		await ctx.db.patch(args.id, { isAvailable });
		const after = await ctx.db.get(args.id);
		await recordRevision(ctx, args.id, 'updated', pickSnapshot(after!), {
			editor: args.editor,
			note: isAvailable ? 'Marked available' : 'Marked unavailable',
		});
		return { isAvailable };
	},
});

/** Soft semantics: we record a final `deleted` snapshot BEFORE removing the row,
 *  so the item's history (and last-known state) survive the deletion. */
export const deleteMenuItem = mutation({
	args: { id: v.id('menuItems'), editor: v.optional(v.string()) },
	handler: async (ctx, args) => {
		const item = await ctx.db.get(args.id);
		if (!item) throw new Error('Menu item not found');
		await recordRevision(ctx, args.id, 'deleted', pickSnapshot(item), { editor: args.editor });
		await ctx.db.delete(args.id);
		return { deleted: true };
	},
});

/**
 * Time-travel: re-apply the snapshot from a past revision. This does NOT rewrite
 * history — it patches the live item back to that state and appends a fresh
 * `restored` revision pointing at the source. Restoring is just another edit.
 */
export const restoreMenuItem = mutation({
	args: {
		menuItemId: v.id('menuItems'),
		revision: v.number(),
		editor: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		const item = await ctx.db.get(args.menuItemId);
		if (!item) throw new Error('Menu item not found');

		const target = await ctx.db
			.query('menuItemRevisions')
			.withIndex('by_item', (q) =>
				q.eq('menuItemId', args.menuItemId).eq('revision', args.revision)
			)
			.first();
		if (!target) throw new Error(`Revision ${args.revision} not found for this item`);

		const snapshot = target.snapshot as Snapshot;
		// Patch every snapshot field back. Keys absent from the snapshot are left
		// as-is rather than blindly cleared (we never invented `undefined` writes).
		const patch: Record<string, unknown> = {};
		for (const key of SNAPSHOT_KEYS) {
			if (snapshot[key] !== undefined) patch[key] = snapshot[key];
		}
		await ctx.db.patch(args.menuItemId, patch);

		const after = await ctx.db.get(args.menuItemId);
		const newRevision = await recordRevision(ctx, args.menuItemId, 'restored', pickSnapshot(after!), {
			editor: args.editor,
			restoredFrom: args.revision,
			note: `Restored from revision ${args.revision}`,
		});
		return { revision: newRevision };
	},
});

// ── Categories ───────────────────────────────────────────────────────────────
// Categories are the menu's top-level grouping. They have no provenance log
// (that machinery is menu-item specific) — they're a small, low-churn set, so a
// plain CRUD surface is the right altitude. `name` is the internal/canonical
// label; `displayName` is what guests see; `subtitle` is an optional tagline.
// Ordering is driven by `sortOrder` (the `by_sort` index reads in this order).

/** Create a category. New categories land at the end of the list by default and
 *  are active unless told otherwise. */
export const createCategory = mutation({
	args: {
		name: v.string(),
		displayName: v.optional(v.string()),
		displayNameLocal: v.optional(v.string()),
		subtitle: v.optional(v.string()),
		sortOrder: v.optional(v.number()),
		isActive: v.optional(v.boolean()),
	},
	handler: async (ctx, args) => {
		// Default sortOrder = (current max) + 1, so a new category appends rather
		// than colliding at 0 with whatever already sits at the top.
		let sortOrder = args.sortOrder;
		if (sortOrder === undefined) {
			const last = await ctx.db.query('categories').withIndex('by_sort').order('desc').first();
			sortOrder = (last?.sortOrder ?? -1) + 1;
		}
		return await ctx.db.insert('categories', {
			name: args.name,
			// displayName is required by the schema; fall back to the canonical name
			// so callers can create a category with a single label.
			displayName: args.displayName ?? args.name,
			...(args.displayNameLocal !== undefined ? { displayNameLocal: args.displayNameLocal } : {}),
			...(args.subtitle !== undefined ? { subtitle: args.subtitle } : {}),
			sortOrder,
			isActive: args.isActive ?? true,
		});
	},
});

/** Patch a category. All fields optional (undefined = leave alone). */
export const updateCategory = mutation({
	args: {
		id: v.id('categories'),
		name: v.optional(v.string()),
		displayName: v.optional(v.string()),
		displayNameLocal: v.optional(v.string()),
		subtitle: v.optional(v.string()),
		sortOrder: v.optional(v.number()),
		isActive: v.optional(v.boolean()),
	},
	handler: async (ctx, args) => {
		const { id, ...patch } = args;
		const existing = await ctx.db.get(id);
		if (!existing) throw new Error('Category not found');

		const clean: Record<string, unknown> = {};
		for (const [k, val] of Object.entries(patch)) {
			if (val !== undefined) clean[k] = val;
		}
		await ctx.db.patch(id, clean);
		return { updated: true };
	},
});

/**
 * Delete a category — but only if nothing references it. Menu items carry a
 * required `categoryId`, so removing a category with live items would leave
 * dangling foreign keys (items pointing at a row that no longer exists). We
 * refuse and tell the caller how many items to reassign first; this keeps the
 * data model referentially intact without a cascade we'd later regret.
 */
export const deleteCategory = mutation({
	args: { id: v.id('categories') },
	handler: async (ctx, args) => {
		const existing = await ctx.db.get(args.id);
		if (!existing) throw new Error('Category not found');

		const items = await ctx.db
			.query('menuItems')
			.filter((q) => q.eq(q.field('categoryId'), args.id))
			.collect();
		if (items.length > 0) {
			throw new Error(
				`Cannot delete "${existing.displayName || existing.name}": ${items.length} menu item${items.length === 1 ? '' : 's'} still use this category. Reassign or delete them first.`
			);
		}

		await ctx.db.delete(args.id);
		return { deleted: true };
	},
});

/**
 * Attach an uploaded blob to an item (browser flow: POST file to
 * `media.generateUploadUrl`, then call this with the returned storageId). Writes
 * a `media` row, points the item at it, and records the image change.
 */
export const setItemImage = mutation({
	args: {
		menuItemId: v.id('menuItems'),
		storageId: v.id('_storage'),
		filename: v.string(),
		contentType: v.string(),
		alt: v.optional(v.string()),
		editor: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		const item = await ctx.db.get(args.menuItemId);
		if (!item) throw new Error('Menu item not found');

		const mediaId = await ctx.db.insert('media', {
			storageId: args.storageId,
			filename: args.filename,
			contentType: args.contentType,
			...(args.alt ? { alt: args.alt } : {}),
			uploadedAt: Date.now(),
		});
		// New media wins over any legacy static path.
		await ctx.db.patch(args.menuItemId, { mediaId, imageUrl: undefined });

		const after = await ctx.db.get(args.menuItemId);
		await recordRevision(ctx, args.menuItemId, 'updated', pickSnapshot(after!), {
			editor: args.editor,
			note: 'Image updated',
		});
		return { mediaId };
	},
});
