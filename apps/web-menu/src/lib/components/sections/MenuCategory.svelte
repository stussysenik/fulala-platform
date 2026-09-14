<script lang="ts">
	/**
	 * Section: a full menu category — the look the dumplings and noodles
	 * screens shipped hardcoded, now a composable block. Photo, bilingual +
	 * Chinese name, price, allergen badges (via TvCategory → TvMenuItem).
	 *
	 * Layer rule: sections fetch via queries and compose atoms; pages are
	 * just config. Reads the category by stable name (portable across
	 * deployments). The show* flags arrive as page-level overrides spread by
	 * SectionRenderer, so the per-page kill switches still win.
	 */
	import { browser } from '$app/environment';
	import { useQuery } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import TvCategory from '$lib/components/tv/TvCategory.svelte';
	import { readyForDisplay } from '$lib/domain/menuItem';

	/** Stable category name to read (portable across deployments). */
export let categoryName: string;
/** Page-level display overrides (default: show everything). */
export let showImages: boolean = true;
export let showChinese: boolean = true;
export let showAllergens: boolean = true;
export let layout: 'list' | 'bento' = 'list';
export let showTitle: boolean = false;
/** Max items to show (0 = all). For TV pages that rotate between halves. */
export let maxItems: number = 0;
/** Skip first N items (for second page of a rotating pair). */
export let offsetItems: number = 0;

const category = browser
	? useQuery(api.menu.getCategoryWithItems, { name: categoryName })
	: null;

// Hard rail: only finished items reach a customer screen. Half-built drafts
// (no name, no price) stay in the admin until staff complete them.
$: allItems = readyForDisplay($category?.items ?? []);
$: items = offsetItems > 0 || maxItems > 0
	? allItems.slice(offsetItems, offsetItems + (maxItems || allItems.length))
	: allItems;
</script>

{#if $category && items.length > 0}
	<TvCategory
		category={$category}
		{items}
		{showImages}
		{showChinese}
		{showAllergens}
		{layout}
		{showTitle}
	/>
{/if}
