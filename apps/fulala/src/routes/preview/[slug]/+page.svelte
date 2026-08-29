<script lang="ts">
	/**
	 * /preview/[slug] — the public, shareable, mobile-friendly view of a locked
	 * menu page. Same locked deliverable as the TV (LockedMenuPage), but upright
	 * (no 90° rotation) and inside PreviewStage so it scales to any screen and the
	 * true 100% pixels stay reachable. This is also the customer's phone view of
	 * the menu.
	 */
	import { browser } from '$app/environment';
	import { page } from '$app/stores';
	import { useQuery } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import LockedMenuPage from '$lib/components/locked/LockedMenuPage.svelte';
	import PreviewStage from '$lib/components/locked/PreviewStage.svelte';
	import { DEFAULT_SECTION_CONFIGS } from '$lib/domain/sectionConfig';

	// Captured at init — the route remounts per slug, so this is stable.
	const slug = $page.params.slug ?? '';

	const configQuery = browser
		? useQuery(api.displaySections.getPublishedConfig, { slug })
		: null;
	$: sections = ($configQuery ?? DEFAULT_SECTION_CONFIGS[slug])?.sections ?? [];

	const pageSettingsQuery = browser ? useQuery(api.settings.getPageSettings) : null;
	$: pageSettings = ($pageSettingsQuery?.[slug] as Record<string, boolean> | undefined) ?? {};
	$: overrides = {
		showImages: pageSettings.showImages ?? true,
		showChinese: pageSettings.showChinese ?? true,
		showAllergens: pageSettings.showAllergens ?? true
	};
</script>

<svelte:head><title>FULALA.CZ — Menu</title></svelte:head>

<div class="preview-route">
	<PreviewStage width={1080} height={1920}>
		<LockedMenuPage {sections} {overrides} />
	</PreviewStage>
</div>

<style>
	:global(html), :global(body) {
		margin: 0;
		padding: 0;
		height: 100%;
		background: #1c1b19;
	}
	.preview-route {
		position: fixed;
		inset: 0;
	}
</style>
