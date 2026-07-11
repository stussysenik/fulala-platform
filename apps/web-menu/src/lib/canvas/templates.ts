/**
 * Starter templates — opinionated documents modeled on how mature restaurants
 * actually lay menus out, so a new page begins as a real design, not a blank
 * frame:
 *   - photo-board : image-forward TV board (the current dim-sum style)
 *   - list-menu   : dense, categorized printed list with dotted leaders and a
 *                   right price column — the classic Czech jídelna layout
 *                   (Havelská Koruna et al.)
 *   - weekly-lunch: a polední menu — week header + a row per weekday (Mon–Fri)
 *
 * Each builder returns a CanvasDoc; the editor binds the foodGrid categories to
 * the live menu. Category names are left blank on purpose (they differ per
 * deployment) — the section's heading hints what to drop in.
 */
import { createNode, defaultDoc, type CanvasDoc, type CanvasNode } from './document';
import { styleForRole, type TypeRole } from './typography';

function text(id: string, role: TypeRole, body: string, local?: string, h = 110): CanvasNode {
	const node = createNode('text', { id, h });
	if (node.type === 'text') {
		node.role = role;
		node.style = styleForRole(role);
		node.text = body;
		if (local) node.textLocal = local;
	}
	return node;
}

function grid(
	id: string,
	opts: Partial<{ photos: boolean; leader: boolean; columns: number; h: number }> = {},
): CanvasNode {
	const node = createNode('foodGrid', { id, h: opts.h ?? 520 });
	if (node.type === 'foodGrid') {
		node.showPhotos = opts.photos ?? true;
		node.leader = opts.leader ?? false;
		node.columns = opts.columns ?? (opts.photos === false ? 1 : 0);
		node.gap = opts.photos === false ? 8 : 24;
	}
	return node;
}

export interface MenuTemplate {
	id: string;
	label: string;
	description: string;
	formatId: string;
	build(slug: string): CanvasDoc;
}

export const TEMPLATES: MenuTemplate[] = [
	{
		id: 'tv-display',
		label: 'TV display (live screen)',
		description:
			'The in-store TV look — FULALA header + a photo menu of one category, bound to live data.',
		formatId: 'tv-portrait',
		build(slug) {
			const doc = defaultDoc(slug, 'tv-portrait');
			doc.name = 'TV display';
			const g = grid('grid', { photos: true });
			if (g.type === 'foodGrid') {
				g.categoryName = 'noodle-soups';
				g.showChinese = true;
				g.showPrices = true;
			}
			doc.nodes = [
				text('brand', 'display', 'FULALA.CZ', undefined, 120),
				text('heading', 'headline', 'NOODLE SOUPS', 'Polévky s nudlemi', 80),
				g,
			];
			return doc;
		},
	},
	{
		id: 'picture-grid',
		label: 'Picture wall (photos only)',
		description:
			'An image-only grid — just the dishes, no text. Great for ice-cream, snacks & drinks.',
		formatId: 'tv-portrait',
		build(slug) {
			const doc = defaultDoc(slug, 'tv-portrait');
			doc.name = 'Picture wall';
			const g = grid('grid', { photos: true });
			if (g.type === 'foodGrid') {
				g.categoryName = 'noodle-soups';
				g.photosOnly = true;
				g.columns = 3;
				g.photoSize = 'l';
				g.gap = 16;
			}
			doc.nodes = [text('brand', 'display', 'FULALA.CZ', undefined, 120), g];
			return doc;
		},
	},
	{
		id: 'photo-board',
		label: 'Photo board',
		description: 'Image-forward TV board — title, banner, a photo grid of one category.',
		formatId: 'tv-portrait',
		build(slug) {
			const doc = defaultDoc(slug, 'tv-portrait');
			doc.name = 'Photo board';
			doc.nodes = [
				text('title', 'display', 'MENU', undefined, 130),
				createNode('banner', { id: 'banner', h: 110 }),
				grid('grid', { photos: true }),
			];
			return doc;
		},
	},
	{
		id: 'list-menu',
		label: 'List menu (Czech jídelna)',
		description: 'Dense categorized list — dotted leaders, right price column. Print-ready A4.',
		formatId: 'a4-portrait',
		build(slug) {
			const doc = defaultDoc(slug, 'a4-portrait');
			doc.name = 'List menu';
			doc.nodes = [
				text('title', 'display', 'JÍDELNÍ LÍSTEK', 'Menu', 120),
				text('h-soups', 'headline', 'Polévky', 'Soups', 70),
				grid('g-soups', { photos: false, leader: true, h: 240 }),
				text('h-mains', 'headline', 'Hlavní jídla', 'Main dishes', 70),
				grid('g-mains', { photos: false, leader: true, h: 520 }),
				text('h-sides', 'headline', 'Přílohy', 'Sides', 70),
				grid('g-sides', { photos: false, leader: true, h: 200 }),
			];
			return doc;
		},
	},
	{
		id: 'weekly-lunch',
		label: 'Weekly lunch (polední menu)',
		description: 'A week header and a row per weekday — set the current week, fill Mon–Fri.',
		formatId: 'a4-portrait',
		build(slug) {
			const doc = defaultDoc(slug, 'a4-portrait');
			doc.name = 'Weekly lunch';
			const days: Array<[string, string]> = [
				['Pondělí', 'Monday'],
				['Úterý', 'Tuesday'],
				['Středa', 'Wednesday'],
				['Čtvrtek', 'Thursday'],
				['Pátek', 'Friday'],
			];
			doc.nodes = [
				text('title', 'display', 'POLEDNÍ MENU', 'Weekly lunch', 110),
				text('week', 'subhead', 'Týden / Week —', undefined, 60),
				...days.flatMap(([cs, en], i) => [
					text(`d-${i}`, 'headline', cs, en, 58),
					grid(`g-${i}`, { photos: false, leader: true, h: 150 }),
				]),
			];
			return doc;
		},
	},
];

export function getTemplate(id: string): MenuTemplate | undefined {
	return TEMPLATES.find((t) => t.id === id);
}
