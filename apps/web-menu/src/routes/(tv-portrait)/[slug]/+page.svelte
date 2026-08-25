<script lang="ts">
	import { browser } from '$app/environment';
	import { page } from '$app/stores';
	import { useQuery } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import SectionRenderer from '$lib/components/sections/SectionRenderer.svelte';
	import { DEFAULT_SECTION_CONFIGS } from '@fulala/domain';
	import { activeSeason } from '$lib/tv/seasonStore';

	// TV screens are fixed to one URL — they don't navigate between slugs.
	// Reading the param once at init is correct; a reload picks up any change.
	// Route params are always present when the route matches; non-null is safe.
	const SLUG: string = $page.params.slug!;

	// Season resolution (D4 chain #3→#5): if an active season overrides this
	// slug's content, use that config; otherwise fall through to the published
	// config → built-in default → info-cards fallback. The ?season=<id> param
	// (dev/admin) forces a specific season regardless of date for preview.
	const previewSeasonId = import.meta.env.DEV
		? $page.url.searchParams.get('season')
		: null;

	const seasonQuery = browser && !previewSeasonId
		? useQuery(api.seasons.getActiveSeason, { slug: SLUG })
		: null;
	const previewSeasonQuery = browser && previewSeasonId
		? useQuery(api.seasons.getSeason, { id: previewSeasonId })
		: null;

	const configQuery = browser
		? useQuery(api.displaySections.getPublishedConfig, { slug: SLUG })
		: null;

	// Push the resolved season to the layout store for skin application.
	$: $activeSeason = previewSeasonId ? ($previewSeasonQuery ?? null) : ($seasonQuery ?? null);

	// D4 resolution chain: season content → published → default → info fallback.
	// A season active but without an override for this slug falls through.
	$: sections = (
		$activeSeason?.content?.[SLUG] ??
		$configQuery ??
		DEFAULT_SECTION_CONFIGS[SLUG] ??
		DEFAULT_SECTION_CONFIGS['tv-info']
	).sections;

	const pageSettingsQuery = browser ? useQuery(api.settings.getPageSettings) : null;
	$: pageSettings = $pageSettingsQuery?.[SLUG] ?? {};
	$: overrides = {
		showImages: pageSettings.showImages ?? true,
		showChinese: pageSettings.showChinese ?? true,
		showAllergens: pageSettings.showAllergens ?? true,
		layout: (pageSettings.layout as 'list' | 'bento') ?? 'list',
	};
</script>

<div class="tv-page">
	<SectionRenderer {sections} {overrides} />
</div>

<style>
	.tv-page {
		flex: 1;
		display: flex;
		flex-direction: column;
		min-height: 0;
		--tv-item-shrink: 1;
	}
</style>
