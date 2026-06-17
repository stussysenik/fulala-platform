/**
 * Provenance reads — the menu item audit trail surfaced for the UI.
 *
 * `menuItemRevisions` is written by `menuAdmin.ts`; here we only read it. Each
 * snapshot's image is resolved to a signed URL on read (same rule as the live
 * menu) so the history viewer can render exactly how a past version looked,
 * image and all.
 */

import { v } from 'convex/values';
import { query } from './_generated/server';
import type { Id } from './_generated/dataModel';
import type { QueryCtx } from './_generated/server';

/** Resolve a snapshot's image: canonical `media` blob first, legacy path next. */
async function resolveSnapshotImage(
	ctx: QueryCtx,
	snapshot: Record<string, unknown>
): Promise<string | null> {
	const mediaId = snapshot.mediaId as Id<'media'> | undefined;
	if (mediaId) {
		const media = await ctx.db.get(mediaId);
		if (media) {
			const url = await ctx.storage.getUrl(media.storageId);
			if (url) return url;
		}
	}
	return (snapshot.imageUrl as string | undefined) ?? null;
}

/**
 * Full edit history for one item, newest first. Each entry carries its resolved
 * `imageUrl` so a past revision renders faithfully (text + price + photo).
 */
export const getItemHistory = query({
	args: { menuItemId: v.id('menuItems') },
	handler: async (ctx, args) => {
		const revisions = await ctx.db
			.query('menuItemRevisions')
			.withIndex('by_item', (q) => q.eq('menuItemId', args.menuItemId))
			.order('desc')
			.collect();

		return Promise.all(
			revisions.map(async (rev) => ({
				...rev,
				imageUrl: await resolveSnapshotImage(ctx, (rev.snapshot ?? {}) as Record<string, unknown>),
			}))
		);
	},
});

/**
 * Recent changes across the whole menu (the activity feed). Defaults to 50;
 * each row includes the item's current name when it still exists, so the feed
 * is readable without a second lookup.
 */
export const getRecentChanges = query({
	args: { limit: v.optional(v.number()) },
	handler: async (ctx, args) => {
		const limit = args.limit ?? 50;
		const revisions = await ctx.db
			.query('menuItemRevisions')
			.withIndex('by_created')
			.order('desc')
			.take(limit);

		return Promise.all(
			revisions.map(async (rev) => {
				const item = await ctx.db.get(rev.menuItemId);
				const snap = (rev.snapshot ?? {}) as Record<string, unknown>;
				return {
					...rev,
					itemName: (item?.name ?? (snap.name as string | undefined)) ?? 'Unknown item',
					itemExists: item !== null,
				};
			})
		);
	},
});

/** Lightweight stats for an item's history badge (count + last edit time). */
export const getItemRevisionMeta = query({
	args: { menuItemId: v.id('menuItems') },
	handler: async (ctx, args) => {
		const revisions = await ctx.db
			.query('menuItemRevisions')
			.withIndex('by_item', (q) => q.eq('menuItemId', args.menuItemId))
			.order('desc')
			.collect();
		return {
			count: revisions.length,
			lastChangedAt: revisions[0]?.createdAt ?? null,
			lastChangeType: revisions[0]?.changeType ?? null,
		};
	},
});
