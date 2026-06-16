/**
 * Menu reads. Images are resolved to signed URLs on read from the `media`
 * registry — never stored as hardcoded deployment URLs (spec 2.7), so blobs can
 * move (e.g. a future Hetzner cutover) without rewriting rows.
 */

import { query } from './_generated/server';
import type { Id } from './_generated/dataModel';
import type { QueryCtx } from './_generated/server';

async function resolveMediaUrl(ctx: QueryCtx, mediaId: Id<'media'> | undefined) {
	if (!mediaId) return null;
	const media = await ctx.db.get(mediaId);
	if (!media) return null;
	return ctx.storage.getUrl(media.storageId);
}

export const listCategories = query({
	args: {},
	handler: async (ctx) => {
		const cats = await ctx.db.query('categories').withIndex('by_sort').collect();
		return cats.filter((c) => c.isActive);
	},
});

/** Full menu: active items per category, with on-read image URLs. */
export const listMenu = query({
	args: {},
	handler: async (ctx) => {
		const items = await ctx.db.query('menuItems').collect();
		return Promise.all(
			items
				.filter((i) => i.isAvailable)
				.sort((a, b) => a.sortOrder - b.sortOrder)
				.map(async (item) => ({
					...item,
					imageUrl: await resolveMediaUrl(ctx, item.mediaId),
				}))
		);
	},
});
