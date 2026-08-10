<script lang="ts">
	import { getContext } from 'svelte';
	import type { Writable } from 'svelte/store';
	import type { Doc } from '../../../../convex/_generated/dataModel';
	import type { ThemeConfig } from '$lib/theme/defaults';
	import { defaultTheme } from '$lib/theme/defaults';
	import PriceDisplay from '../PriceDisplay.svelte';
	import DietaryTags from '../DietaryTags.svelte';
	import MenuItemImage from '../MenuItemImage.svelte';
	import { createEventDispatcher } from 'svelte';

	export let categories: Array<Doc<'categories'> & { items: Doc<'menuItems'>[] }>;
	export let config: {
		columnsPerRow?: number;
		showCheckboxes?: boolean;
		showItemNumbers?: boolean;
		showImages?: boolean;
		categoryStyle?: 'header' | 'tabs' | 'colored';
	} = {};

	const dispatch = createEventDispatcher<{
		select: { item: Doc<'menuItems'> };
	}>();

	const themeStore = getContext<Writable<ThemeConfig>>('theme');
	$: theme = $themeStore ?? defaultTheme;

	// Tab navigation for 'tabs' style
	let activeCategory: string | null = null;
	$: if (categories.length > 0 && !activeCategory) {
		activeCategory = categories[0]._id;
	}

	$: displayCategories =
		config.categoryStyle === 'tabs' && activeCategory
			? categories.filter((c) => c._id === activeCategory)
			: categories;

	$: columns = config.columnsPerRow ?? 3;
	$: showImages = config.showImages ?? true;

	function handleItemClick(item: Doc<'menuItems'>) {
		if (!item.isAvailable) return;
		dispatch('select', { item });
	}
</script>

<div class="card-grid-menu">
	{#if config.categoryStyle === 'tabs'}
		<nav class="category-tabs" role="tablist">
			{#each categories as category}
				<button
					role="tab"
					class="tab-button"
					class:active={activeCategory === category._id}
					on:click={() => (activeCategory = category._id)}
					aria-selected={activeCategory === category._id}
				>
					{category.displayName}
				</button>
			{/each}
		</nav>
	{/if}

	{#each displayCategories as category (category._id)}
		<section class="category-section">
			{#if config.categoryStyle !== 'tabs'}
				<header class="category-header">
					<h2 class="category-title">{category.displayName}</h2>
				</header>
			{/if}

			<div class="cards-grid" style:--columns={columns}>
				{#each category.items as item, index (item._id)}
					<button
						class="menu-card"
						class:unavailable={!item.isAvailable}
						class:with-image={showImages && item.imageUrl}
						disabled={!item.isAvailable}
						style:--i={index}
						on:click={() => handleItemClick(item)}
						type="button"
					>
						{#if showImages && item.imageUrl}
							<div class="card-image">
								<MenuItemImage src={item.imageUrl} alt={item.name} />
							</div>
						{/if}

						<div class="card-content">
							<h3 class="card-title">{item.name}</h3>

							{#if item.description}
								<p class="card-description">{item.description}</p>
							{/if}

							{#if item.dietaryTags && item.dietaryTags.length > 0}
								<div class="card-tags">
									<DietaryTags tags={item.dietaryTags} />
								</div>
							{/if}

							<div class="card-footer">
								<span class="card-price"><PriceDisplay price={item.price} /></span>

								{#if item.isAvailable}
									<span class="add-btn" aria-hidden="true"></span>
								{:else if !showImages || !item.imageUrl}
									<span class="unavailable-tag">Unavailable</span>
								{/if}
							</div>
						</div>
					</button>
				{/each}
			</div>
		</section>
	{/each}
</div>

<style>
	.card-grid-menu {
		display: flex;
		flex-direction: column;
		gap: var(--spacing-section-margin, 4rem);
	}

	.category-tabs {
		display: flex;
		gap: var(--space-1, 0.25rem);
		overflow-x: auto;
		padding-bottom: var(--space-3, 1rem);
		border-bottom: 1px solid var(--color-border, #e5e5e5);
		-webkit-overflow-scrolling: touch;
	}

	.tab-button {
		padding: var(--space-2, 0.5rem) var(--space-4, 1rem);
		border: none;
		background: transparent;
		font-family: var(--font-body, system-ui);
		font-size: var(--text-body, 1rem);
		font-weight: 500;
		color: var(--color-text-muted, #666);
		cursor: pointer;
		white-space: nowrap;
		border-radius: var(--radius-md, 8px);
		transition: all var(--anim-duration-quick, 200ms) var(--anim-ease-exit, ease);
	}

	.tab-button:hover {
		color: var(--color-text, #1a1a1a);
	}

	.tab-button.active {
		color: var(--color-text, #1a1a1a);
		box-shadow: inset 0 -2px 0 0 var(--color-text, #1a1a1a);
	}

	.category-section {
		display: flex;
		flex-direction: column;
		gap: var(--space-4, 1.5rem);
	}

	.category-header {
		padding: 0;
	}

	.category-title {
		font-family: var(--font-headline, Georgia, serif);
		font-size: clamp(1.6rem, 3vw, 2.25rem);
		font-weight: 600;
		color: var(--color-text, #1a1a1a);
		margin: 0;
		letter-spacing: -0.01em;
		line-height: 1.1;
	}

	.cards-grid {
		display: grid;
		grid-template-columns: repeat(var(--columns, 3), 1fr);
		gap: var(--space-5, 2rem);
	}

	.menu-card {
		display: flex;
		flex-direction: column;
		background: transparent;
		border: none;
		border-radius: 0;
		overflow: visible;
		cursor: pointer;
		text-align: left;
		padding: 0;
		width: 100%;
		font: inherit;
		color: inherit;
		/* Staggered entrance — one orchestrated reveal, tuned by --i per card. */
		animation: card-in var(--anim-duration-slow, 600ms) var(--anim-ease-enter, ease) both;
		animation-delay: calc(var(--i, 0) * 60ms);
	}

	@keyframes card-in {
		from {
			opacity: 0;
			transform: translateY(14px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	.menu-card.unavailable {
		cursor: not-allowed;
	}

	.card-image {
		position: relative;
		width: 100%;
		aspect-ratio: 4 / 3;
		overflow: hidden;
		border-radius: var(--radius-lg, 12px);
		background: var(--color-border, #f0f0f0);
	}

	/* MenuItemImage ships a fixed-pixel container for list/TV use; inside a card it
	   must fill the 4:3 frame instead of floating at its intrinsic ~150px. */
	.card-image :global(.image-container) {
		width: 100%;
		height: 100%;
	}

	.card-image :global(img) {
		width: 100%;
		height: 100%;
		object-fit: cover;
		/* Subtle zoom on hover — the image breathes, the card doesn't "lift". */
		transition: transform var(--anim-duration-slow, 600ms) var(--anim-ease-exit, ease);
	}

	.menu-card:hover:not(:disabled) .card-image :global(img) {
		transform: scale(1.04);
	}

	.card-content {
		display: flex;
		flex-direction: column;
		gap: var(--space-1, 0.25rem);
		padding: var(--space-3, 1rem) 0 0;
		flex: 1;
	}

	.card-title {
		font-family: var(--font-headline, Georgia, serif);
		font-size: var(--text-lg, 1.125rem);
		font-weight: 600;
		color: var(--color-text, #1a1a1a);
		margin: 0;
		line-height: 1.25;
		letter-spacing: -0.01em;
	}

	.card-description {
		font-family: var(--font-body, system-ui);
		font-size: var(--text-sm, 0.875rem);
		color: var(--color-text-muted, #666);
		margin: 0;
		line-height: 1.5;
		display: -webkit-box;
		line-clamp: 2;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}

	.card-tags {
		margin-top: var(--space-1, 0.25rem);
	}

	/* Footer: price + a quiet "+" circle on a shared baseline across the row. */
	.card-footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-top: auto;
		padding-top: var(--space-3, 1rem);
		gap: var(--space-2, 0.5rem);
	}

	.card-price {
		font-weight: 600;
		font-size: var(--text-lg, 1.125rem);
		flex-shrink: 0;
		min-width: fit-content;
	}

	/* The "+" — a refined circle, not a pill. Appears quiet, fills on hover. */
	.add-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 38px;
		height: 38px;
		border-radius: 50%;
		border: 1px solid var(--color-border, #e5e5e5);
		background: transparent;
		flex-shrink: 0;
		transition:
			background-color var(--anim-duration-quick, 200ms) var(--anim-ease-enter, ease),
			border-color var(--anim-duration-quick, 200ms) var(--anim-ease-enter, ease);
	}

	.add-btn::before {
		content: '+';
		font-family: var(--font-body, system-ui);
		font-size: 1.25rem;
		line-height: 1;
		color: var(--color-text, #1a1a1a);
		margin-top: -1px;
		transition: color var(--anim-duration-quick, 200ms) ease;
	}

	.menu-card:hover:not(:disabled) .add-btn {
		background: var(--color-text, #1a1a1a);
		border-color: var(--color-text, #1a1a1a);
	}

	.menu-card:hover:not(:disabled) .add-btn::before {
		color: var(--color-surface, #fff);
	}

	/* Graceful mute for unavailable — never a shouting overlay. */
	.unavailable-tag {
		font-size: var(--text-sm, 0.875rem);
		font-weight: 500;
		color: var(--color-text-muted, #999);
		letter-spacing: 0.02em;
	}

	.menu-card.unavailable .card-image :global(img) {
		filter: grayscale(0.85);
		opacity: 0.5;
	}

	.menu-card.unavailable .card-title {
		color: var(--color-text-muted, #999);
	}

	@media (max-width: 768px) {
		.cards-grid {
			grid-template-columns: repeat(2, 1fr);
			gap: var(--space-4, 1.5rem);
		}
	}

	@media (max-width: 480px) {
		.cards-grid {
			grid-template-columns: 1fr;
			gap: var(--space-4, 1.5rem);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.menu-card {
			animation: none;
		}
		.card-image :global(img) {
			transition: none;
		}
	}
</style>
