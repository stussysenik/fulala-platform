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
import { mutation } from './_generated/server';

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
		const existing = await ctx.db.query('categories').first();
		if (existing) return { seeded: false, reason: 'already seeded' };

		const now = Date.now();

		// VAT config (canonical 12% inclusive).
		await ctx.db.insert('settings', {
			key: 'vat-config',
			value: { rate: 0.12, mode: 'inclusive' },
			updatedAt: now,
		});

		// Categories.
		const dumplings = await ctx.db.insert('categories', {
			name: 'dumplings',
			displayName: 'Dumplings',
			displayNameLocal: 'Knedlíčky',
			sortOrder: 1,
			isActive: true,
		});
		const drinks = await ctx.db.insert('categories', {
			name: 'drinks',
			displayName: 'Drinks',
			displayNameLocal: 'Nápoje',
			sortOrder: 2,
			isActive: true,
		});

		// Menu items (prices in haléř via fromCzk).
		await ctx.db.insert('menuItems', {
			name: 'Pork Soup Dumplings',
			nameLocal: 'Xiao Long Bao',
			price: fromCzk(149),
			categoryId: dumplings,
			isAvailable: true,
			sortOrder: 1,
			itemCode: 'D1',
			priceTiers: [
				{ quantity: '6ks', price: fromCzk(149) },
				{ quantity: '12ks', price: fromCzk(269) },
			],
			optionGroups: [
				{ key: 'spiceLevel', values: ['mild', 'medium', 'hot'], required: false },
			],
		});
		await ctx.db.insert('menuItems', {
			name: 'Jasmine Tea',
			nameLocal: 'Jasmínový čaj',
			price: fromCzk(45),
			categoryId: drinks,
			isAvailable: true,
			sortOrder: 1,
			optionGroups: [
				{ key: 'temperature', values: ['hot', 'iced'], required: true },
			],
		});

		// Floor plan + 6 tables.
		const floor = await ctx.db.insert('floorPlans', {
			name: 'Main Floor',
			width: 1000,
			height: 700,
			isActive: true,
			createdAt: now,
			updatedAt: now,
		});
		for (let i = 1; i <= 6; i++) {
			await ctx.db.insert('tables', {
				name: `Table ${i}`,
				code: `T-${String(i).padStart(2, '0')}`,
				capacity: i <= 4 ? 2 : 4,
				shape: 'round',
				status: 'available',
				position: { x: 100 + (i % 3) * 250, y: 100 + Math.floor(i / 4) * 250, width: 120, height: 120 },
				floorId: floor,
				isActive: true,
			});
		}

		// Owner login (dev only — F4 weak hash, localhost only).
		await ctx.db.insert('adminUsers', {
			email: 'owner@fulala.local',
			passwordHash: await hashPassword('fulala-dev'),
			name: 'Owner',
			role: 'owner',
			isActive: true,
			createdAt: now,
			updatedAt: now,
		});

		return { seeded: true };
	},
});
