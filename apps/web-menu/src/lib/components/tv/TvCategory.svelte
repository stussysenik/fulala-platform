<script lang="ts">
	import TvMenuItem from './TvMenuItem.svelte';
	import { autofit } from '$lib/actions/autofit';
	import type { Doc } from '../../../../convex/_generated/dataModel';

	export let category: Doc<'categories'>;
	export let items: Doc<'menuItems'>[];

	// Per-page display overrides, passed down to each item (default: show everything)
	export let showImages: boolean = true;
	export let showChinese: boolean = true;
	export let showAllergens: boolean = true;

	// Fill mode (default) is the single-category-per-page TV look: the category
	// stretches to fill the page and items space out evenly. When a page stacks
	// several categories (a snapshot / full-menu view), set fill=false so each
	// category sizes to its content and they stack naturally — autofit then
	// scales the whole stack to fit. In that mode we also show a section title.
	export let fill: boolean = true;
	export let showTitle: boolean = false;
	export let layout: 'list' | 'bento' = 'list';

	// Show both languages for category title
	$: titleCS = category.displayNameLocal || category.displayName;
	$: titleEN = category.displayNameLocal ? category.displayName : '';

	$: sortedItems = [...items].sort((a, b) => a.sortOrder - b.sortOrder);
	$: availableItems = sortedItems.filter((item) => item.isAvailable);

	// ── Constraint-level fit prediction ─────────────────────────────────────
	// Calculate whether items will fit BEFORE rendering. The autofit action
	// only reacts AFTER overflow; this predicts the needed scale from known
	// dimensions so we start closer to the answer and never ship a layout
	// that relies on scaling alone to avoid overlap.
	//
	// Formula:
	//   available = contentArea(1626) - showTitle ? titleBand(110) : 0
	//   needed    = itemCount × perItemHeight(272)
	//   scale     = clamp(available / needed, floor(0.3), 1)
	$: itemCount = availableItems.length;
	$: predictedScale = (() => {
		if (itemCount === 0) return 1;
		const contentArea = 1626;
		const titleBand = 110;
		// Without images, items are shorter (~180px each)
		const perItem = showImages ? 272 : 180;
		const floor = 0.3;
		const available = contentArea - (showTitle ? titleBand : 0);
		return Math.max(floor, Math.min(1, available / (itemCount * perItem)));
	})();
</script>

{#if category.isActive}
	<section class="tv-category" class:no-fill={!fill} data-item-count={availableItems.length}>
		{#if showTitle}
			<header class="tv-category-title">
				<span class="cat-cs">{titleCS}</span>
				{#if titleEN}<span class="cat-en">{titleEN}</span>{/if}
			</header>
		{/if}
		<div
			class="tv-items"
			class:no-fill={!fill}
			class:bento={layout === 'bento'}
			style:--tv-predicted-scale={predictedScale}
			use:autofit={predictedScale}
		>
			{#each availableItems as item (item._id)}
				<TvMenuItem {item} {showImages} {showChinese} {showAllergens} {layout} />
			{/each}
		</div>
	</section>
{/if}

<style>
	.tv-category {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
		padding-top: var(--tv-content-pad-top, 12px);
	}
	/* Stacked (multi-category) mode: size to content, don't stretch. */
	.tv-category.no-fill {
		flex: 0 0 auto;
		min-height: auto;
	}

	.tv-items {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-height: 0;
		justify-content: flex-start;
		gap: var(--tv-item-gap, 20px);
	}
	.tv-items.no-fill {
		flex: 0 0 auto;
		min-height: auto;
		justify-content: flex-start;
		gap: var(--tv-item-gap, 20px);
	}
	.tv-items.bento {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		grid-auto-rows: 1fr;
		gap: var(--tv-section-gap, 36px);
		justify-content: unset;
	}

	.tv-category-title {
		display: flex;
		align-items: baseline;
		gap: 12px;
		padding-bottom: 8px;
		margin-bottom: 4px;
		border-bottom: 2px solid var(--color-accent, #e83636);
	}
	.cat-cs {
		font-family: var(--font-headline, 'Cormorant Garamond', serif);
		font-size: var(--tv-title-size, 56px);
		font-weight: 700;
		color: var(--color-text, #2c2c2c);
		line-height: 1.1;
	}
	.cat-en {
		font-size: var(--tv-subtitle-size, 32px);
		color: var(--color-text-muted, #6b6b6b);
		font-weight: 500;
	}
</style>
