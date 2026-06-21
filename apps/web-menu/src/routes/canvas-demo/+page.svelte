<script lang="ts">
	/**
	 * Editor verification route (dev only). Hosts the real CanvasEditor against
	 * static demo data + a starter doc, so the full editing experience can be
	 * image-verified without a backend. Not linked in nav.
	 */
	import CanvasEditor from '$lib/canvas/components/CanvasEditor.svelte';
	import { demoData } from '$lib/canvas/fixtures';
	import { TEMPLATES } from '$lib/canvas/templates';
	import type { CanvasDoc } from '$lib/canvas/document';

	// Seed from the photo-board template, binding its grid to demo data.
	function seed(): CanvasDoc {
		const d = TEMPLATES[0].build('demo');
		return {
			...d,
			nodes: d.nodes.map((n) =>
				n.type === 'foodGrid' && !n.categoryName ? { ...n, categoryName: 'steamed-dumplings' } : n,
			),
		};
	}

	let doc = seed();
	let saveLabel = 'Up to date';

	function onSave(d: CanvasDoc) {
		saveLabel = `Saved ${d.nodes.length} nodes (local)`;
	}
	function onPublish(d: CanvasDoc) {
		saveLabel = `Published “${d.name}” (local)`;
	}
</script>

<div class="host">
	<CanvasEditor bind:doc data={demoData} {onSave} {onPublish} {saveLabel} />
</div>

<svelte:head><title>Canvas editor — demo</title></svelte:head>

<style>
	:global(body) { margin: 0; }
	.host { height: 100vh; }
</style>
