import { describe, expect, it } from 'vitest';
import {
	createNode,
	defaultDoc,
	fromSectionConfig,
	overflowNodes,
	uniqueNodeId,
	validateDoc,
	type CanvasDoc,
	type FoodGridNode,
} from './document';

describe('defaults & factories', () => {
	it('a default doc is a valid empty flow page', () => {
		const doc = defaultDoc('tv-dumplings');
		expect(doc.mode).toBe('flow');
		expect(validateDoc(doc)).toEqual([]);
	});

	it('createNode produces type-correct defaults', () => {
		const grid = createNode('foodGrid') as FoodGridNode;
		expect(grid.type).toBe('foodGrid');
		expect(grid.photoSize).toBe('m');
		expect(grid.itemOrder).toEqual([]);
	});

	it('uniqueNodeId avoids collisions', () => {
		const doc = defaultDoc('s');
		doc.nodes.push(createNode('text', { id: 'text-1' }));
		expect(uniqueNodeId(doc, 'text')).toBe('text-2');
	});
});

describe('validateDoc', () => {
	it('rejects unknown format and mode', () => {
		const bad = { ...defaultDoc('s'), formatId: 'nope', mode: 'wat' } as unknown;
		const errs = validateDoc(bad);
		expect(errs.some((e) => e.includes('format'))).toBe(true);
		expect(errs.some((e) => e.includes('mode'))).toBe(true);
	});

	it('rejects duplicate node ids', () => {
		const doc = defaultDoc('s');
		doc.nodes.push(createNode('text', { id: 'dup' }), createNode('image', { id: 'dup' }));
		expect(validateDoc(doc).some((e) => e.includes('duplicated'))).toBe(true);
	});

	it('rejects non-finite geometry', () => {
		const doc = defaultDoc('s');
		const node = createNode('text');
		(node as { x: number }).x = NaN;
		doc.nodes.push(node);
		expect(validateDoc(doc).some((e) => e.includes('.x'))).toBe(true);
	});
});

describe('fromSectionConfig migration', () => {
	it('wraps legacy sections as section nodes, preserving order & visibility', () => {
		const doc = fromSectionConfig(
			{
				sections: [
					{ id: 'a', type: 'menu-category', props: { categoryName: 'steamed' }, visible: true },
					{ id: 'b', type: 'text-banner', props: { text: 'Hi' }, visible: false },
				],
			},
			'tv-dumplings',
		);
		expect(doc.nodes).toHaveLength(2);
		expect(doc.nodes[0]).toMatchObject({ id: 'a', type: 'section', sectionType: 'menu-category', z: 0 });
		expect(doc.nodes[1]).toMatchObject({ visible: false, z: 1 });
		expect(validateDoc(doc)).toEqual([]);
	});
});

describe('overflowNodes guardrail', () => {
	it('is inert in flow mode', () => {
		const doc: CanvasDoc = { ...defaultDoc('s'), mode: 'flow' };
		doc.nodes.push(createNode('text', { x: 5000, y: 5000 }));
		expect(overflowNodes(doc)).toEqual([]);
	});

	it('flags nodes spilling past the frame in canvas mode', () => {
		const doc: CanvasDoc = { ...defaultDoc('s'), mode: 'canvas' }; // tv-portrait 1080×1920
		doc.nodes.push(createNode('text', { id: 'in', x: 10, y: 10, w: 100, h: 100 }));
		doc.nodes.push(createNode('text', { id: 'out', x: 1040, y: 10, w: 100, h: 100 }));
		const flagged = overflowNodes(doc).map((n) => n.id);
		expect(flagged).toEqual(['out']);
	});
});
