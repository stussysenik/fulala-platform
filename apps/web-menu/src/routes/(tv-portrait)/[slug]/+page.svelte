<script lang="ts">
	import { browser } from '$app/environment';
	import { page } from '$app/stores';
	import { useQuery } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import SectionRenderer from '$lib/components/sections/SectionRenderer.svelte';
	import { DEFAULT_SECTION_CONFIGS } from '$lib/domain/sectionConfig';

	// TV screens are fixed to one URL — they don't navigate between slugs.
	// Reading the param once at init is correct; a reload picks up any change.
	// Route params are always present when the route matches; non-null is safe.
	const SLUG: string = $page.params.slug!;

	const configQuery = browser
		? useQuery(api.displaySections.getPublishedConfig, { slug: SLUG })
		: null;
	// Unknown slugs (not in Convex, not in defaults) fall back to tv-info layout —
	// always has data (info cards), never blank.
	$: sections = (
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
