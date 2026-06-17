/**
 * Media ingestion (spec: `menu-display`). Convex functions cannot read the local
 * filesystem, so image blobs are uploaded from a host-side script
 * (`scripts/seed-images.mjs`) via `generateUploadUrl`, then linked to menu items
 * here. URLs are NEVER persisted — only the `media`→`_storage` reference; the
 * menu query resolves a signed URL on read (`menu.ts resolveMediaUrl`).
 *
 * `linkItemImage` is idempotent: an item that already has a `mediaId` is left
 * untouched, so re-running the seed never duplicates blobs or media rows.
 */

import { v } from 'convex/values';
import { mutation, query } from './_generated/server';

/** One-shot upload URL for a blob (host script POSTs bytes, gets a storageId). */
export const generateUploadUrl = mutation({
	args: {},
	handler: async (ctx) => ctx.storage.generateUploadUrl(),
});

/** Items still missing an image — lets the seed script know what to upload. */
export const itemsMissingImage = query({
	args: {},
	handler: async (ctx) => {
		const items = await ctx.db.query('menuItems').collect();
		return items
			.filter((i) => !i.mediaId)
			.map((i) => ({ id: i._id, name: i.name, itemCode: i.itemCode ?? null }));
	},
});

/**
 * Link a stored blob to a menu item (by stable `itemCode`). Idempotent: if the
 * item already has a `mediaId`, the freshly uploaded blob is discarded and the
 * existing link is kept.
 */
export const linkItemImage = mutation({
	args: {
		itemCode: v.string(),
		storageId: v.id('_storage'),
		filename: v.string(),
		contentType: v.string(),
		alt: v.optional(v.string()),
	},
	handler: async (ctx, args) => {
		const item = (await ctx.db.query('menuItems').collect()).find(
			(i) => i.itemCode === args.itemCode
		);
		if (!item) throw new Error(`No menu item with itemCode '${args.itemCode}'`);

		if (item.mediaId) {
			// Already linked — discard the redundant upload, keep the existing blob.
			await ctx.storage.delete(args.storageId);
			return { linked: false, reason: 'already-linked' as const };
		}

		const mediaId = await ctx.db.insert('media', {
			storageId: args.storageId,
			filename: args.filename,
			contentType: args.contentType,
			...(args.alt ? { alt: args.alt } : {}),
			uploadedAt: Date.now(),
		});
		await ctx.db.patch(item._id, { mediaId });
		return { linked: true, mediaId };
	},
});
