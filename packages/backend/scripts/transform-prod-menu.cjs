#!/usr/bin/env node
/**
 * Transform the real prod (cheery-setter-27) export into a canonical-shaped data
 * module the local backend can ingest. Keeps prod content verbatim, converts
 * prices crowns→haléř (×100 — the canonical Cents unit), references categories
 * by slug (FK remapped at insert time), and appends the new dishes requested.
 *
 * Usage: node scripts/transform-prod-menu.cjs <extractDir> <outFile>
 *   <extractDir> holds categories/, menuItems/, siteSettings/ documents.jsonl
 */
const fs = require('fs');
const path = require('path');

const [extractDir, outFile] = process.argv.slice(2);
if (!extractDir || !outFile) {
	console.error('usage: transform-prod-menu.cjs <extractDir> <outFile>');
	process.exit(1);
}

const readJsonl = (table) =>
	fs
		.readFileSync(path.join(extractDir, table, 'documents.jsonl'), 'utf8')
		.split('\n')
		.filter(Boolean)
		.map((l) => JSON.parse(l));

const czk = (n) => Math.round(n * 100); // crowns → haléř

// ── Categories ────────────────────────────────────────────────────────────────
const prodCats = readJsonl('categories');
const catNameById = {};
const categories = prodCats.map((c) => {
	catNameById[c._id] = c.name;
	const out = {
		name: c.name,
		displayName: c.displayName,
		sortOrder: c.sortOrder,
		isActive: c.isActive !== false,
	};
	if (c.displayNameLocal) out.displayNameLocal = c.displayNameLocal;
	if (c.subtitle) out.subtitle = c.subtitle;
	return out;
});

// ── Items (prod, transformed) ─────────────────────────────────────────────────
// Whitelist only fields the canonical menuItems schema accepts.
const prodItems = readJsonl('menuItems');
const items = prodItems.map((it) => {
	const out = {
		categoryName: catNameById[it.categoryId],
		name: it.name,
		price: czk(it.price),
		sortOrder: it.sortOrder ?? 0,
		isAvailable: it.isAvailable !== false,
	};
	if (it.nameLocal) out.nameLocal = it.nameLocal;
	if (it.nameChinese) out.nameChinese = it.nameChinese;
	if (it.description) out.description = it.description;
	// Image provenance: prod stores TWO layers — `imageStorageId` (the real
	// uploaded photo, blob in `_storage/`) and a legacy `imageUrl` (an older
	// placeholder layer of reused static paths). Prefer the real one and DROP the
	// stale placeholder so a real-photo item never carries a misleading path.
	// The blobs themselves are committed under packages/backend/seed-assets/menu/
	// (+ manifest.json), uploaded into blob storage by scripts/migrate-images.mjs.
	if (it.imageStorageId) out.imageStorageId = it.imageStorageId;
	else if (it.imageUrl) out.imageUrl = it.imageUrl;
	if (Array.isArray(it.allergenNumbers) && it.allergenNumbers.length)
		out.allergenNumbers = it.allergenNumbers.map(Number);
	if (it.itemCode) out.itemCode = it.itemCode;
	return out;
});

// ── New categories requested ──────────────────────────────────────────────────
categories.push(
	{ name: 'specials', displayName: 'SPECIALS', displayNameLocal: 'SPECIALITY', sortOrder: 8, isActive: true },
	{ name: 'desserts', displayName: 'DESSERTS', displayNameLocal: 'DEZERTY', sortOrder: 9, isActive: true },
	{
		name: 'work-lunch',
		displayName: 'WORK LUNCH',
		displayNameLocal: 'PRACOVNÍ OBĚD',
		subtitle: 'Mon–Fri 11:00–14:00 / Po–Pá',
		sortOrder: 10,
		isActive: true,
	}
);

// ── New items requested ───────────────────────────────────────────────────────
items.push(
	{
		categoryName: 'specials',
		name: 'Orange Chicken',
		nameLocal: 'Pomerančové kuře',
		nameChinese: '陈皮鸡',
		description: 'Crispy chicken in a bright sweet-tangy orange glaze',
		price: czk(189),
		sortOrder: 1,
		isAvailable: true,
	},
	{
		categoryName: 'specials',
		name: 'Rou Jia Mo (Chinese Hamburger)',
		nameLocal: 'Rou Jia Mo (čínský hamburger)',
		nameChinese: '肉夹馍',
		description: 'Slow-braised pork stuffed in a toasted flatbread bun',
		price: czk(119),
		sortOrder: 2,
		isAvailable: true,
	},
	{
		categoryName: 'desserts',
		name: 'Mango Sticky Rice',
		nameLocal: 'Mango s lepkavou rýží',
		nameChinese: '芒果糯米饭',
		description: 'Warm coconut sticky rice with fresh mango',
		price: czk(129),
		sortOrder: 1,
		isAvailable: true,
	},
	{
		categoryName: 'work-lunch',
		name: 'Work Lunch — Noodle Box',
		nameLocal: 'Pracovní oběd — nudle',
		description: 'Choice of noodles + a drink. Ready fast, fewest taps.',
		price: czk(159),
		sortOrder: 1,
		isAvailable: true,
	},
	{
		categoryName: 'work-lunch',
		name: 'Work Lunch — Dumpling Box',
		nameLocal: 'Pracovní oběd — knedlíčky',
		description: '6 dumplings + a drink. Office-friendly portion.',
		price: czk(169),
		sortOrder: 2,
		isAvailable: true,
	},
	{
		categoryName: 'work-lunch',
		name: 'Work Lunch — Bao Combo',
		nameLocal: 'Pracovní oběd — bao',
		description: '2 bao + a drink. Light and quick.',
		price: czk(149),
		sortOrder: 3,
		isAvailable: true,
	}
);

// ── Settings carried from prod (theme, customer-info, schedule, page settings) ─
const prodSettings = readJsonl('siteSettings');
const wantKeys = ['theme', 'customer-info', 'menu-schedule', 'page-settings'];
const settings = prodSettings
	.filter((s) => wantKeys.includes(s.key))
	.map((s) => ({ key: s.key, value: s.value }));

// ── Emit ──────────────────────────────────────────────────────────────────────
const banner = `/**
 * AUTO-GENERATED from the real prod export (cheery-setter-27) by
 * scripts/transform-prod-menu.cjs. Do not edit by hand — re-run the script.
 * Prices are in haléř (Cents). Categories referenced by slug; FK remapped on load.
 */
/* eslint-disable */

export interface RealCategory {
	name: string;
	displayName: string;
	displayNameLocal?: string;
	subtitle?: string;
	sortOrder: number;
	isActive: boolean;
}
export interface RealItem {
	categoryName: string;
	name: string;
	nameLocal?: string;
	nameChinese?: string;
	description?: string;
	price: number;
	sortOrder: number;
	isAvailable: boolean;
	/** Legacy static path (older placeholder layer); only when no real photo. */
	imageUrl?: string;
	/** Prod storage id of the REAL uploaded photo; blob committed in seed-assets/menu. */
	imageStorageId?: string;
	itemCode?: string;
	allergenNumbers?: number[];
}
export interface RealSetting {
	key: string;
	value: unknown;
}
`;
const body =
	banner +
	`export const categories: RealCategory[] = ${JSON.stringify(categories, null, 2)};\n\n` +
	`export const items: RealItem[] = ${JSON.stringify(items, null, 2)};\n\n` +
	`export const settings: RealSetting[] = ${JSON.stringify(settings, null, 2)};\n`;

fs.writeFileSync(outFile, body);
console.log(
	`wrote ${outFile}: ${categories.length} categories, ${items.length} items, ${settings.length} settings`
);
