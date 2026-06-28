<script lang="ts">
	/**
	 * Editor verification route (dev only). Hosts the real CanvasEditor against
	 * static demo data + a starter doc, so the full editing experience can be
	 * image-verified without a backend. Not linked in nav.
	 */
	import CanvasEditor from '$lib/canvas/components/CanvasEditor.svelte';
	import { demoData } from '$lib/canvas/fixtures';
	import { menuDataFromFullMenu } from '$lib/canvas/convex-data';
	import { TEMPLATES } from '$lib/canvas/templates';
	import type { CanvasDoc } from '$lib/canvas/document';
	import { browser } from '$app/environment';
	import { useQuery, getConvexClient } from '$lib/convex';
	import { api } from '../../../convex/_generated/api';
	import type { Id } from '../../../convex/_generated/dataModel';

	// Seed from the first template, binding its grid to a real category.
	function seed(): CanvasDoc {
		const d = TEMPLATES[0].build('demo');
		return {
			...d,
			nodes: d.nodes.map((n) =>
				n.type === 'foodGrid' && !n.categoryName ? { ...n, categoryName: 'noodle-soups' } : n,
			),
		};
	}

	let doc = seed();
	let saveLabel = 'Up to date';

	// Run the builder on the LIVE menu (the same data the TVs read). Falls back
	// to the static fixture before the query resolves / when offline, so the
	// editor always has something to draw.
	const fullMenuQuery = browser ? useQuery(api.menu.getFullMenu) : null;
	$: data = $fullMenuQuery ? menuDataFromFullMenu($fullMenuQuery) : demoData;

	function onSave(d: CanvasDoc) {
		saveLabel = `Saved ${d.nodes.length} nodes (local)`;
	}
	function onPublish(d: CanvasDoc) {
		saveLabel = `Published “${d.name}” (local)`;
	}

	// Shared edits hit the real menu item, so they show up on every screen and
	// the public menu — the editor confirms before calling this.
	async function onEditMenuItem(menuItemId: string, patch: Record<string, unknown>) {
		await getConvexClient().mutation(api.menu.updateMenuItem, {
			id: menuItemId as Id<'menuItems'>,
			...patch,
		});
		saveLabel = 'Menu item updated';
	}
</script>

<div class="host">
	<CanvasEditor bind:doc {data} {onSave} {onPublish} {onEditMenuItem} {saveLabel} />
</div>

<svelte:head><title>Canvas editor — demo</title></svelte:head>

<style>
	:global(body) { margin: 0; }
	.host { height: 100vh; }
</style>
