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

/**
 * One image URL per item. Prefer the canonical `media` registry (signed URL);
 * fall back to the legacy static `imageUrl` path (served from web-menu/static).
 * This lets the real prod menu — which references images by static path — render
 * without a blob migration.
 */
async function resolveItemImage(
	ctx: QueryCtx,
	item: { mediaId?: Id<'media'>; imageUrl?: string }
): Promise<string | null> {
	return (await resolveMediaUrl(ctx, item.mediaId)) ?? item.imageUrl ?? null;
}

export const listCategories = query({
	args: {},
	handler: async (ctx) => {
		const cats = await ctx.db.query('categories').withIndex('by_sort').collect();
		return cats.filter((c) => c.isActive);
	},
});

/**
 * Active categories, sorted. Canonical name consumed by `menu.fulala.cz`
 * (`Menu.svelte`, admin) — a name-aligned twin of `listCategories` so the
 * web-menu subscription set resolves on the kernel instead of looping the
 * sync socket on a missing path (FunctionPathNotFound).
 */
export const getCategories = query({
	args: {},
	handler: async (ctx) => {
		const cats = await ctx.db.query('categories').withIndex('by_sort').collect();
		return cats.filter((c) => c.isActive);
	},
});

/**
 * Every menu item with its on-read image URL. Returns items UNFILTERED — the
 * customer view (`Menu.svelte`) applies the `isReadyForDisplay` rail and admin
 * surfaces read the same data raw. Sorted by `sortOrder` for stable display.
 */
export const getMenuItems = query({
	args: {},
	handler: async (ctx) => {
		const items = await ctx.db.query('menuItems').collect();
		return Promise.all(
			items
				.sort((a, b) => a.sortOrder - b.sortOrder)
				.map(async (item) => ({
					...item,
					imageUrl: await resolveItemImage(ctx, item),
				}))
		);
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
					imageUrl: await resolveItemImage(ctx, item),
				}))
		);
	},
});

/**
 * Active categories, each with its (unfiltered) items + on-read image URLs.
 *
 * This is the menu surface (`menu.fulala.cz`) read path, centralized into the
 * headless kernel so both surfaces share one backend. It intentionally returns
 * ALL items per category — the client applies the "ready for display" rail
 * (`readyForDisplay`) so the admin can read the same data unfiltered.
 */
export const getFullMenu = query({
	args: {},
	handler: async (ctx) => {
		const categories = await ctx.db.query('categories').withIndex('by_sort').collect();
		const items = await Promise.all(
			(await ctx.db.query('menuItems').collect()).map(async (item) => ({
				...item,
				imageUrl: await resolveItemImage(ctx, item),
			}))
		);

		return categories
			.filter((c) => c.isActive)
			.map((category) => ({
				...category,
				items: items
					.filter((item) => item.categoryId === category._id)
					.sort((a, b) => a.sortOrder - b.sortOrder),
			}));
	},
});
