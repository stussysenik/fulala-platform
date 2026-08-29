import { describe, expect, it } from 'vitest';
import { NODE_FIELDS, fieldsFor } from './properties';
import { NODE_TYPES, createNode } from './document';

describe('node field specs', () => {
	it('covers every node type', () => {
		for (const t of NODE_TYPES) {
			expect(NODE_FIELDS[t]).toBeDefined();
		}
	});

	it('every required (non-optional) field key resolves on a fresh node', () => {
		// Optional node props (textLocal, url, color, stroke…) may legitimately be
		// absent on a fresh node — the inspector falls back to ''. Only assert the
		// keys that the factory always sets.
		const optional = new Set(['textLocal', 'url', 'color', 'stroke', 'fill']);
		for (const t of NODE_TYPES) {
			const node = createNode(t) as unknown as Record<string, unknown>;
			for (const f of fieldsFor(t)) {
				if (f.kind === 'role' || f.key.includes('.') || optional.has(f.key)) continue;
				expect(node, `${t}.${f.key}`).toHaveProperty(f.key);
			}
		}
	});

	it('field kinds are all valid and labels non-empty', () => {
		const kinds = new Set(['text', 'textarea', 'number', 'boolean', 'color', 'select', 'category', 'menuItem', 'role']);
		for (const specs of Object.values(NODE_FIELDS)) {
			for (const f of specs) {
				expect(kinds.has(f.kind)).toBe(true);
				expect(f.label.length).toBeGreaterThan(0);
			}
		}
	});
});
