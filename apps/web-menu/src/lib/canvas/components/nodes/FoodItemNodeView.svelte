<script lang="ts">
	/** Food-item node — one dish, bound by id and resolved through the data port. */
	import type { FoodItemNode } from '../../document';
	import type { MenuDataSource } from '../../data';
	import FoodCard from './FoodCard.svelte';

	export let node: FoodItemNode;
	export let data: MenuDataSource;

	$: item = node.menuItemId ? data.item(node.menuItemId) : undefined;
</script>

{#if item}
	<FoodCard
		{item}
		showPhoto={node.showPhoto}
		showPrice={node.showPrice}
		showChinese={node.showChinese}
	/>
{:else}
	<div class="unbound">Pick a dish</div>
{/if}

<style>
	.unbound {
		display: flex;
		align-items: center;
		justify-content: center;
		height: 100%;
		min-height: 80px;
		border: 1px dashed #d9d5ca;
		border-radius: 12px;
		color: #b6b1a6;
		font: 500 14px 'DM Mono', monospace;
	}
</style>
