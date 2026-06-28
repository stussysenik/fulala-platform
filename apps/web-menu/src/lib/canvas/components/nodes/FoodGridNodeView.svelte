<script lang="ts">
	/**
	 * Food-grid node — a category rendered as a grid/list of dishes. The "grid
	 * of foods for spatial visibility". Supports columns (0 = single column),
	 * a hand-tuned item order (hybrid mode C), and a max-items cap.
	 */
	import type { FoodGridNode } from '../../document';
	import type { MenuDataSource, MenuItemView } from '../../data';
	import FoodCard from './FoodCard.svelte';

	export let node: FoodGridNode;
	export let data: MenuDataSource;

	function ordered(items: MenuItemView[], order: string[]): MenuItemView[] {
		if (order.length === 0) return items;
		const byId = new Map(items.map((i) => [i.id, i]));
		const picked = order.map((id) => byId.get(id)).filter((i): i is MenuItemView => Boolean(i));
		const rest = items.filter((i) => !order.includes(i.id));
		return [...picked, ...rest];
	}

	$: all = node.categoryName ? data.itemsInCategory(node.categoryName).filter((i) => i.available) : [];
	$: items = (() => {
		const o = ordered(all, node.itemOrder);
		return node.maxItems > 0 ? o.slice(0, node.maxItems) : o;
	})();
	$: columns = node.columns > 0 ? node.columns : 1;
</script>

<div
	class="food-grid"
	style:grid-template-columns={`repeat(${columns}, 1fr)`}
	style:gap={`${node.gap}px`}
>
	{#each items as item (item.id)}
		<FoodCard
			{item}
			showPhoto={node.showPhotos}
			photosOnly={node.photosOnly}
			photoSize={node.photoSize}
			showPrice={node.showPrices}
			showChinese={node.showChinese}
			leader={node.leader}
		/>
	{:else}
		<div class="grid-empty">No dishes in “{node.categoryName || 'category'}”.</div>
	{/each}
</div>

<style>
	.food-grid {
		display: grid;
		width: 100%;
	}
	.grid-empty {
		grid-column: 1 / -1;
		padding: 24px;
		text-align: center;
		color: #b6b1a6;
		font: 500 14px 'DM Mono', monospace;
	}
</style>
