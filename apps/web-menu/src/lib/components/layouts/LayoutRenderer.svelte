<script lang="ts">
	import { browser } from '$app/environment';
	import { useQuery } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import type { Doc } from '../../../../convex/_generated/dataModel';
	import DimSumGrid from './DimSumGrid.svelte';
	import CardGrid from './CardGrid.svelte';
	import TraditionalChineseGrid from './TraditionalChineseGrid.svelte';
	import Menu from '../Menu.svelte';
	import { createEventDispatcher } from 'svelte';
	import { readyForDisplay } from '$lib/domain/menuItem';

	// Which page type to fetch layout for
	export let pageType: 'display' | 'order' = 'display';

	// Allow override of layout via prop (useful for preview in admin)
	export let layoutOverride: 'standard-list' | 'dim-sum-grid' | 'card-grid' | 'traditional-chinese' | null = null;

	const dispatch = createEventDispatcher<{
		select: { item: Doc<'menuItems'>; quantity?: number };
	}>();

	// Fetch active layout from database for this page type
	const layoutQuery = browser ? useQuery(api.layouts.getActiveLayout, { pageType }) : null;
	$: layoutData = $layoutQuery;

	// Fetch full menu data. Hard rail: incomplete drafts are filtered out of
	// every category before any layout renders them — no 0 Kč placeholders on
	// a customer screen or in the order flow.
	const menuQuery = browser ? useQuery(api.menu.getFullMenu) : null;
	$: categories = ($menuQuery ?? []).map((c) => ({ ...c, items: readyForDisplay(c.items) }));

	// Determine which layout to use.
	$: resolvedLayout = layoutOverride ?? layoutData?.layoutType ?? 'standard-list';
	// Order surfaces must be tap-to-add. The standard-list layout renders the
	// display-only <Menu /> (no select dispatch), so on an order page it would be
	// inert — upgrade that one fallback to the selectable card grid. Any layout the
	// owner explicitly picks for ordering (all grids dispatch select) is respected.
	$: layoutType =
		pageType === 'order' && resolvedLayout === 'standard-list' ? 'card-grid' : resolvedLayout;
	$: layoutConfig = layoutData?.config ?? {
		columnsPerRow: 1,
		showCheckboxes: false,
		showItemNumbers: false,
		showImages: true,
		categoryStyle: 'header' as 'header' | 'tabs' | 'colored',
		showQuantityInput: false,
		colorScheme: 'classic-red' as 'classic-red' | 'jade-green' | 'gold',
	};

	// When an order page is upgraded to the card grid, the inherited list config
	// carries columnsPerRow:1 — which makes the grid render giant full-width cards
	// with undersized images. Give the order grid a proper multi-column config
	// (the card grid's own media queries collapse it to 2/1 columns on phones).
	$: upgradedToCards = pageType === 'order' && resolvedLayout === 'standard-list';
	$: effectiveConfig = upgradedToCards
		? { ...layoutConfig, columnsPerRow: 3, showImages: true, categoryStyle: 'header' as const }
		: layoutConfig;

	function handleItemSelect(event: CustomEvent<{ item: Doc<'menuItems'>; quantity?: number }>) {
		dispatch('select', event.detail);
	}
</script>

<div class="layout-renderer">
	{#if layoutType === 'dim-sum-grid'}
		<DimSumGrid {categories} config={effectiveConfig} on:select={handleItemSelect} />
	{:else if layoutType === 'card-grid'}
		<CardGrid {categories} config={effectiveConfig} on:select={handleItemSelect} />
	{:else if layoutType === 'traditional-chinese'}
		<TraditionalChineseGrid {categories} config={effectiveConfig} on:select={handleItemSelect} />
	{:else}
		<!-- Standard list layout - use existing Menu component -->
		<Menu />
	{/if}
</div>

<style>
	.layout-renderer {
		width: 100%;
	}
</style>
