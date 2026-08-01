/**
 * Convex adapter for the {@link DocStore} port — backs the editor's
 * draft/publish/version operations with `convex/canvasDocs.ts`. The editor
 * depends only on the interface, so swapping this for {@link InMemoryDocStore}
 * (offline demo, tests) leaves it unchanged.
 *
 * A `slug` here is a design's docId (CanvasDoc.slug), matching the canvasDocs
 * functions. The screen→design binding lives in display-channels, not here.
 */
import type { ConvexClient } from 'convex/browser';
import { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';
import type { CanvasDoc } from './document';
import type { DocStore, DocVersion, PublishResult } from './store';

export class ConvexDocStore implements DocStore {
	constructor(private client: ConvexClient) {}

	async loadDraft(slug: string): Promise<CanvasDoc | null> {
		return (await this.client.query(api.canvasDocs.getDraftDoc, { docId: slug })) ?? null;
	}

	async saveDraft(slug: string, doc: CanvasDoc): Promise<void> {
		await this.client.mutation(api.canvasDocs.saveDraft, { docId: slug, doc });
	}

	async loadPublished(slug: string): Promise<CanvasDoc | null> {
		return (await this.client.query(api.canvasDocs.getPublishedDoc, { docId: slug })) ?? null;
	}

	async publish(slug: string, opts: { note?: string } = {}): Promise<PublishResult> {
		return await this.client.mutation(api.canvasDocs.publish, { docId: slug, note: opts.note });
	}

	async listVersions(slug: string): Promise<DocVersion[]> {
		const rows = await this.client.query(api.canvasDocs.getVersions, { docId: slug });
		return rows.map((r) => ({
			versionId: r._id,
			version: r.version,
			publishedAt: r.publishedAt,
			note: r.note,
			doc: r.settings as CanvasDoc,
		}));
	}

	async restore(versionId: string): Promise<PublishResult> {
		return await this.client.mutation(api.canvasDocs.restoreVersion, {
			versionId: versionId as Id<'displayVersions'>,
		});
	}
}
