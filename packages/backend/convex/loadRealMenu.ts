/**
 * One-shot loader: replace the placeholder seed with the REAL prod menu
 * (cheery-setter-27 snapshot, transformed by scripts/transform-prod-menu.cjs)
 * plus the newly-requested dishes. Run locally with:
 *
 *   npx convex run loadRealMenu:run
 *
 * IMPORTANT: this re-inserts items with their LEGACY `imageUrl` (static paths /
 * inline base64), which 404 on the web-site surfaces. ALWAYS follow a load with
 * the image migration so every item points at blob storage instead:
 *
 *   PUBLIC_CONVEX_URL=http://127.0.0.1:3210 node scripts/migrate-images.mjs
 *
 * Idempotent: clears `categories` + `menuItems` then re-inserts from the
 * generated data module, remapping category FKs by slug. Also upserts the
 * carried-over menu settings (theme, customer-info, schedule, page-settings).
 */

import { internalMutation } from './_generated/server';
import { categories as CATS, items as ITEMS, settings as SETTINGS } from './realMenuData';

export const run = internalMutation({
	args: {},
	handler: async (ctx) => {
		// Clear menu tables (items first — they reference categories).
		for (const it of await ctx.db.query('menuItems').collect()) await ctx.db.delete(it._id);
		for (const c of await ctx.db.query('categories').collect()) await ctx.db.delete(c._id);

		// Insert categories, building slug → new id.
		const idBySlug = new Map<string, string>();
		for (const c of CATS) {
			const id = await ctx.db.insert('categories', {
				name: c.name,
				displayName: c.displayName,
				sortOrder: c.sortOrder,
				isActive: c.isActive,
				...(c.displayNameLocal ? { displayNameLocal: c.displayNameLocal } : {}),
				...(c.subtitle ? { subtitle: c.subtitle } : {}),
			});
			idBySlug.set(c.name, id);
		}

		// Insert items, remapping categoryId by slug. Skip orphans defensively.
		let inserted = 0;
		let skipped = 0;
		for (const it of ITEMS) {
			const categoryId = idBySlug.get(it.categoryName);
			if (!categoryId) {
				skipped++;
				continue;
			}
			await ctx.db.insert('menuItems', {
				categoryId: categoryId as never,
				name: it.name,
				price: it.price,
				sortOrder: it.sortOrder,
				isAvailable: it.isAvailable,
				...(it.nameLocal ? { nameLocal: it.nameLocal } : {}),
				...(it.nameChinese ? { nameChinese: it.nameChinese } : {}),
				...(it.description ? { description: it.description } : {}),
				...(it.imageUrl ? { imageUrl: it.imageUrl } : {}),
				...(it.itemCode ? { itemCode: it.itemCode } : {}),
				...(it.allergenNumbers?.length ? { allergenNumbers: it.allergenNumbers } : {}),
			});
			inserted++;
		}

		// Upsert carried-over settings by key.
		for (const s of SETTINGS) {
			const existing = await ctx.db
				.query('settings')
				.withIndex('by_key', (q) => q.eq('key', s.key))
				.unique();
			const patch = { key: s.key, value: s.value, updatedAt: Date.now() };
			if (existing) await ctx.db.patch(existing._id, patch);
			else await ctx.db.insert('settings', patch);
		}

		return { categories: CATS.length, itemsInserted: inserted, itemsSkipped: skipped, settings: SETTINGS.length };
	},
});
