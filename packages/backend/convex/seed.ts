/**
 * Seed the LOCAL/dev deployment with canonical data — idempotent (safe to run
 * repeatedly). No live connection: data is reconstructed locally, and images are
 * left to be attached from static `/images` later (F2 — backups lack blobs).
 *
 * NEVER run against production. This module exists only to make localhost
 * demonstrable per the strangler plan.
 */

import { v } from 'convex/values';
import { fromCzk } from '@fulala/domain';
import { mutation, type MutationCtx } from './_generated/server';
import { ensureDefaultLayouts } from './layouts.js';

/** Stable itemCode by item name — used to backfill rows seeded before codes existed. */
const ITEM_CODES: Record<string, string> = {
	'Pork Soup Dumplings': 'D1',
	'Shrimp Dumplings': 'D2',
	'Veggie Dumplings': 'D3',
	'Classic Pork Bao': 'A1',
	'Spicy Beef Bao': 'A2',
	'Mushroom Veggie Bao': 'A3',
	'Dan Dan Noodles': 'N1',
	'Beef Brisket Noodles': 'N2',
	'Veggie Stir-fry Noodles': 'N3',
	'Smashed Cucumber Salad': 'S1',
	'Edamame': 'S2',
	'Spring Rolls': 'S3',
	'Jasmine Tea': 'B1',
	'Tsingtao Beer': 'B2',
	'Kofola': 'B3',
	'Wang Lao Ji': 'B4',
	'Homemade Lemonade': 'B5',
};

async function backfillItemCodes(ctx: MutationCtx) {
	const items = await ctx.db.query('menuItems').collect();
	for (const item of items) {
		const code = ITEM_CODES[item.name];
		if (code && item.itemCode !== code) await ctx.db.patch(item._id, { itemCode: code });
	}
}

async function hashPassword(password: string): Promise<string> {
	const data = new TextEncoder().encode(password + 'fulala_salt_2025');
	const digest = await crypto.subtle.digest('SHA-256', data);
	return Array.from(new Uint8Array(digest))
		.map((b) => b.toString(16).padStart(2, '0'))
		.join('');
}

export const seedAll = mutation({
	args: { ownerPassword: v.optional(v.string()) },
	handler: async (ctx) => {
		const now = Date.now();

		// VAT config (canonical 12% inclusive).
		const existingVat = await ctx.db.query('settings').withIndex('by_key', q => q.eq('key', 'vat-config')).first();
		if (!existingVat) {
			await ctx.db.insert('settings', {
				key: 'vat-config',
				value: { rate: 0.12, mode: 'inclusive' },
				updatedAt: now,
			});
		}

		// Ordering kill switch — ON for the local demo.
		const existingOrdering = await ctx.db.query('settings').withIndex('by_key', q => q.eq('key', 'ordering-enabled')).first();
		if (!existingOrdering) {
			await ctx.db.insert('settings', {
				key: 'ordering-enabled',
				value: true,
				updatedAt: now,
			});
		}

		// Helper to find or create category.
		const ensureCategory = async (name: string, displayName: string, displayNameLocal: string, sortOrder: number) => {
			const existing = await ctx.db.query('categories').filter(q => q.eq(q.field('name'), name)).first();
			if (existing) return existing._id;
			return await ctx.db.insert('categories', {
				name, displayName, displayNameLocal, sortOrder, isActive: true
			});
		};

		const dumplings = await ensureCategory('dumplings', 'Dumplings', 'Knedlíčky', 1);
		const bao = await ensureCategory('bao', 'Baozi', 'Bao', 2);
		const noodles = await ensureCategory('noodles', 'Noodles', 'Nudle', 3);
		const sides = await ensureCategory('sides', 'Sides', 'Předkrmy & Přílohy', 4);
		const drinks = await ensureCategory('drinks', 'Drinks', 'Nápoje', 5);

		// Helper to find or create menu item.
		const ensureItem = async (data: any) => {
			const existing = await ctx.db.query('menuItems').filter(q => q.eq(q.field('itemCode'), data.itemCode)).first();
			if (existing) {
				await ctx.db.patch(existing._id, data);
				return existing._id;
			}
			return await ctx.db.insert('menuItems', { ...data, isAvailable: true });
		};

		// --- Dumplings ---
		await ensureItem({
			name: 'Pork Soup Dumplings', nameLocal: 'Xiao Long Bao',
			price: fromCzk(149), categoryId: dumplings, sortOrder: 1, itemCode: 'D1',
			priceTiers: [
				{ quantity: '6ks', price: fromCzk(149) },
				{ quantity: '12ks', price: fromCzk(269) },
			],
			optionGroups: [{ key: 'spiceLevel', values: ['mild', 'medium', 'hot'], required: false }],
		});
		await ensureItem({
			name: 'Shrimp Dumplings', nameLocal: 'Har Gow',
			price: fromCzk(169), categoryId: dumplings, sortOrder: 2, itemCode: 'D2',
			priceTiers: [
				{ quantity: '4ks', price: fromCzk(169) },
				{ quantity: '8ks', price: fromCzk(299) },
			],
		});
		await ensureItem({
			name: 'Veggie Dumplings', nameLocal: 'Zeleninové knedlíčky',
			price: fromCzk(139), categoryId: dumplings, sortOrder: 3, itemCode: 'D3',
		});

		// --- Bao ---
		await ensureItem({
			name: 'Classic Pork Bao', nameLocal: 'Vepřové bao',
			price: fromCzk(89), categoryId: bao, sortOrder: 1, itemCode: 'A1',
		});
		await ensureItem({
			name: 'Spicy Beef Bao', nameLocal: 'Pikantní hovězí bao',
			price: fromCzk(95), categoryId: bao, sortOrder: 2, itemCode: 'A2',
		});
		await ensureItem({
			name: 'Mushroom Veggie Bao', nameLocal: 'Houbové bao',
			price: fromCzk(85), categoryId: bao, sortOrder: 3, itemCode: 'A3',
		});

		// --- Noodles ---
		await ensureItem({
			name: 'Dan Dan Noodles', nameLocal: 'Dan Dan nudle',
			price: fromCzk(185), categoryId: noodles, sortOrder: 1, itemCode: 'N1',
			optionGroups: [{ key: 'spiceLevel', values: ['mild', 'medium', 'hot', 'insane'], required: true }],
		});
		await ensureItem({
			name: 'Beef Brisket Noodles', nameLocal: 'Nudle s hovězím hrudím',
			price: fromCzk(215), categoryId: noodles, sortOrder: 2, itemCode: 'N2',
		});
		await ensureItem({
			name: 'Veggie Stir-fry Noodles', nameLocal: 'Smažené vegetariánské nudle',
			price: fromCzk(175), categoryId: noodles, sortOrder: 3, itemCode: 'N3',
		});

		// --- Sides ---
		await ensureItem({
			name: 'Smashed Cucumber Salad', nameLocal: 'Okurkový salát',
			price: fromCzk(65), categoryId: sides, sortOrder: 1, itemCode: 'S1',
		});
		await ensureItem({
			name: 'Edamame', nameLocal: 'Edamame',
			price: fromCzk(75), categoryId: sides, sortOrder: 2, itemCode: 'S2',
		});
		await ensureItem({
			name: 'Spring Rolls', nameLocal: 'Jarní závitky',
			price: fromCzk(85), categoryId: sides, sortOrder: 3, itemCode: 'S3',
		});

		// --- Drinks ---
		await ensureItem({
			name: 'Jasmine Tea', nameLocal: 'Jasmínový čaj',
			price: fromCzk(45), categoryId: drinks, sortOrder: 1, itemCode: 'B1',
			optionGroups: [{ key: 'temperature', values: ['hot', 'iced'], required: true }],
		});
		await ensureItem({
			name: 'Tsingtao Beer', nameLocal: 'Pivo Tsingtao',
			price: fromCzk(65), categoryId: drinks, sortOrder: 2, itemCode: 'B2',
		});
		await ensureItem({
			name: 'Kofola', nameLocal: 'Kofola',
			price: fromCzk(45), categoryId: drinks, sortOrder: 3, itemCode: 'B3',
		});
		await ensureItem({
			name: 'Wang Lao Ji', nameLocal: 'Wang Lao Ji',
			price: fromCzk(55), categoryId: drinks, sortOrder: 4, itemCode: 'B4',
		});
		await ensureItem({
			name: 'Homemade Lemonade', nameLocal: 'Domácí limonáda',
			price: fromCzk(65), categoryId: drinks, sortOrder: 5, itemCode: 'B5',
		});

		// Floor plan + 6 tables.
		const existingFloor = await ctx.db.query('floorPlans').first();
		const floorId = existingFloor?._id ?? await ctx.db.insert('floorPlans', {
			name: 'Main Floor', width: 1000, height: 700, isActive: true, createdAt: now, updatedAt: now,
		});

		for (let i = 1; i <= 6; i++) {
			const code = `T-${String(i).padStart(2, '0')}`;
			const existingTable = await ctx.db.query('tables').withIndex('by_code', q => q.eq('code', code)).first();
			if (!existingTable) {
				await ctx.db.insert('tables', {
					name: `Table ${i}`, code, capacity: i <= 4 ? 2 : 4, shape: 'round', status: 'available',
					position: { x: 100 + (i % 3) * 250, y: 100 + Math.floor(i / 4) * 250, width: 120, height: 120 },
					floorId, isActive: true,
				});
			}
		}

		// Owner login.
		const existingOwner = await ctx.db.query('adminUsers').withIndex('by_email', q => q.eq('email', 'owner@fulala.local')).first();
		if (!existingOwner) {
			await ctx.db.insert('adminUsers', {
				email: 'owner@fulala.local', passwordHash: await hashPassword('fulala-dev'),
				name: 'Owner', role: 'owner', isActive: true, createdAt: now, updatedAt: now,
			});
		}

		// Layouts.
		await ensureDefaultLayouts(ctx);

		return { seeded: true };
	},
});
