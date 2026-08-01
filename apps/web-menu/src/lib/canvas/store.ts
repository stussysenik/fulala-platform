/**
 * Persistence port — how the editor talks to "somewhere docs live", without
 * knowing where that is.
 *
 * The composer depends on this interface, never on Convex. A Convex adapter
 * (Phase 5) implements `DocStore` over the existing draft/publish/
 * `displayVersions` pipeline; {@link InMemoryDocStore} implements it for tests
 * and Storybook. Swap the adapter, the editor is unchanged — frontend
 * decoupled from backend (ports & adapters).
 */
import type { CanvasDoc } from './document';

export interface DocVersion {
	versionId: string;
	version: number;
	publishedAt: number;
	note?: string;
	doc: CanvasDoc;
}

/** Live | frozen publish target, per slug (the "host on TV" toggle). */
export type PublishKind = 'live' | 'frozen';

export interface PublishResult {
	version: number;
}

export interface DocStore {
	/** Editing copy for a slug, or null to start from a default. */
	loadDraft(slug: string): Promise<CanvasDoc | null>;
	saveDraft(slug: string, doc: CanvasDoc): Promise<void>;
	/** What the TV currently renders, or null = built-in default. */
	loadPublished(slug: string): Promise<CanvasDoc | null>;
	/**
	 * Promote the draft to live. `frozenImageUrl` is set when publishing a
	 * frozen export instead of a live render.
	 */
	publish(slug: string, opts?: { note?: string; kind?: PublishKind; frozenImageUrl?: string }): Promise<PublishResult>;
	listVersions(slug: string): Promise<DocVersion[]>;
	restore(versionId: string): Promise<PublishResult>;
}

/**
 * In-memory adapter — deterministic (an injected `clock`, default 0, keeps it
 * Convex-isolate-safe and test-stable). Never used in prod; the seam exists so
 * the editor can be built and demoed with zero backend.
 */
export class InMemoryDocStore implements DocStore {
	private drafts = new Map<string, CanvasDoc>();
	private published = new Map<string, CanvasDoc>();
	private versions = new Map<string, DocVersion[]>();
	private seq = 0;

	constructor(private clock: () => number = () => 0) {}

	async loadDraft(slug: string): Promise<CanvasDoc | null> {
		return this.drafts.get(slug) ?? this.published.get(slug) ?? null;
	}

	async saveDraft(slug: string, doc: CanvasDoc): Promise<void> {
		this.drafts.set(slug, structuredClone(doc));
	}

	async loadPublished(slug: string): Promise<CanvasDoc | null> {
		return this.published.get(slug) ?? null;
	}

	async publish(slug: string, opts: { note?: string } = {}): Promise<PublishResult> {
		const draft = this.drafts.get(slug);
		if (!draft) throw new Error(`No draft to publish for "${slug}"`);
		this.published.set(slug, structuredClone(draft));
		const list = this.versions.get(slug) ?? [];
		const version = list.length + 1;
		this.seq += 1;
		list.unshift({
			versionId: `v-${this.seq}`,
			version,
			publishedAt: this.clock(),
			note: opts.note,
			doc: structuredClone(draft),
		});
		this.versions.set(slug, list);
		return { version };
	}

	async listVersions(slug: string): Promise<DocVersion[]> {
		return [...(this.versions.get(slug) ?? [])];
	}

	async restore(versionId: string): Promise<PublishResult> {
		for (const [slug, list] of this.versions) {
			const found = list.find((v) => v.versionId === versionId);
			if (found) {
				this.drafts.set(slug, structuredClone(found.doc));
				return this.publish(slug, { note: `Restored from version ${found.version}` });
			}
		}
		throw new Error('Version not found');
	}
}
