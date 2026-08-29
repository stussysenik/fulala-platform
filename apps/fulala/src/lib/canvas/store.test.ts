import { describe, expect, it } from 'vitest';
import { InMemoryDocStore } from './store';
import { defaultDoc } from './document';

describe('InMemoryDocStore (DocStore port contract)', () => {
	it('draft falls back to published, publish snapshots, versions count up', async () => {
		const store = new InMemoryDocStore();
		expect(await store.loadDraft('s')).toBeNull();

		await store.saveDraft('s', defaultDoc('s'));
		const v1 = await store.publish('s', { note: 'first' });
		expect(v1.version).toBe(1);

		const v2 = await store.publish('s');
		expect(v2.version).toBe(2);

		const versions = await store.listVersions('s');
		expect(versions.map((v) => v.version)).toEqual([2, 1]); // newest first
		expect(versions[1].note).toBe('first');
	});

	it('publish without a draft throws', async () => {
		const store = new InMemoryDocStore();
		await expect(store.publish('missing')).rejects.toThrow(/No draft/);
	});

	it('restore re-publishes an old version as a new one', async () => {
		const store = new InMemoryDocStore();
		await store.saveDraft('s', { ...defaultDoc('s'), name: 'original' });
		await store.publish('s');
		await store.saveDraft('s', { ...defaultDoc('s'), name: 'changed' });
		await store.publish('s');

		const [, oldest] = await store.listVersions('s');
		const result = await store.restore(oldest.versionId);
		expect(result.version).toBe(3);
		expect((await store.loadPublished('s'))?.name).toBe('original');
	});
});
