<script lang="ts">
	/**
	 * TemplateGallery — visual template picker for canvas creation. Shows every
	 * template as a live mini-preview (the actual CanvasRenderer at small scale)
	 * so the manager sees the design, not a card. Pick one → it spawns a draft
	 * and opens the editor.
	 */
	import { TEMPLATES, type MenuTemplate } from '../templates';
	import CanvasRenderer from './CanvasRenderer.svelte';
	import { demoData } from '../fixtures';
	import type { CanvasDoc } from '../document';

	export let onPick: (template: MenuTemplate) => void;

	// Demo data so previews render structure without a Convex query.
	const previewData = demoData;

	function previewDoc(t: MenuTemplate): CanvasDoc {
		const doc = t.build('preview');
		doc.nodes = doc.nodes.map((n) => ({ ...n, id: `prev-${n.id}` }));
		return doc;
	}
</script>

<div class="gallery">
	{#each TEMPLATES as t (t.id)}
		<button class="template-card" on:click={() => onPick(t)}>
			<div class="preview-frame" class:tv={t.formatId.startsWith('tv')}>
				<CanvasRenderer doc={previewDoc(t)} data={previewData} guides={false} />
			</div>
			<div class="meta">
				<span class="label">{t.label}</span>
				<span class="desc">{t.description}</span>
			</div>
		</button>
	{/each}
</div>

<style>
	.gallery {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
		gap: 1rem;
	}
	.template-card {
		border: 1px solid #e5e5e5;
		border-radius: 12px;
		background: #fff;
		padding: 0.75rem;
		cursor: pointer;
		text-align: left;
		transition: border-color 0.15s, box-shadow 0.15s;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}
	.template-card:hover {
		border-color: var(--accent, #2563eb);
		box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
	}
	.preview-frame {
		aspect-ratio: 210 / 297;
		overflow: hidden;
		border-radius: 8px;
		background: #fafafa;
		display: flex;
	}
	.preview-frame.tv {
		aspect-ratio: 1080 / 1920;
		height: 200px;
	}
	.preview-frame :global(svg),
	.preview-frame :global(img) {
		max-width: 100%;
	}
	.meta {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.label {
		font-size: 0.8125rem;
		font-weight: 600;
		color: #1a1a1a;
	}
	.desc {
		font-size: 0.6875rem;
		color: #888;
		line-height: 1.3;
	}
</style>
