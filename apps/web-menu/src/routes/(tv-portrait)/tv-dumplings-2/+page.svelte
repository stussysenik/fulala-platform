<script lang="ts">
	/**
	 * tv-dumplings-2 — second half of dumplings (D6-D10) for TV rotation.
	 * Pairs with tv-dumplings (D1-D5) to avoid overflow on portrait screens.
	 */
	import { browser } from '$app/environment';
	import { useQuery } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import SectionRenderer from '$lib/components/sections/SectionRenderer.svelte';
	import { DEFAULT_SECTION_CONFIGS } from '$lib/domain/sectionConfig';
	import { t } from '$lib/i18n/store';

	const SLUG = 'tv-dumplings-2';

	const configQuery = browser
		? useQuery(api.displaySections.getPublishedConfig, { slug: SLUG })
		: null;
	$: sections = ($configQuery ?? DEFAULT_SECTION_CONFIGS[SLUG]).sections;

	const pageSettingsQuery = browser ? useQuery(api.settings.getPageSettings) : null;
	$: pageSettings = $pageSettingsQuery?.[SLUG] ?? {};
	$: overrides = {
		showImages: pageSettings.showImages ?? false,
		showChinese: pageSettings.showChinese ?? true,
		showAllergens: pageSettings.showAllergens ?? true,
		layout: (pageSettings.layout as 'list' | 'bento') ?? 'list',
		showTitle: true,
	};
</script>

<svelte:head>
	<title>FULALA.CZ | {$t.tvDumplingsTitle}</title>
</svelte:head>

<div class="tv-dumplings-page">
	<SectionRenderer {sections} {overrides} />
</div>

<style>
	.tv-dumplings-page {
		flex: 1;
		display: flex;
		flex-direction: column;
		min-height: 0;
	}
</style>
