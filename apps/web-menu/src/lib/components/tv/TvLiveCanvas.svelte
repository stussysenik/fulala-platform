<script lang="ts">
	/**
	 * Live canvas surface for a TV screen. Mounted by (tv-portrait)/+layout ONLY
	 * when a screen has a published design toggled live — so the getFullMenu
	 * subscription it opens exists only on canvas-driven screens, never on the
	 * plain section TVs (keeps the free-tier query count down; see the websocket
	 * reconnect-burn history). Unmounting on un-publish tears the subscription down.
	 */
	import CanvasRenderer from '$lib/canvas/components/CanvasRenderer.svelte';
	import { menuDataFromFullMenu } from '$lib/canvas/convex-data';
	import { demoData } from '$lib/canvas/fixtures';
	import type { CanvasDoc } from '$lib/canvas/document';
	import { useQuery } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';

	export let doc: CanvasDoc;

	// Same menu source the section TVs read. Falls back to the static fixture
	// for the sub-second before the live data arrives, so the panel never flashes
	// empty paper.
	const fullMenuQuery = useQuery(api.menu.getFullMenu);
	$: menuData = $fullMenuQuery ? menuDataFromFullMenu($fullMenuQuery as any) : demoData;
</script>

<CanvasRenderer {doc} data={menuData} guides={false} />
