<script lang="ts">
	/**
	 * NodeView — positions one node for the active layout mode and renders its
	 * content. Pure deliverable: no selection, no drag (the editor overlays that
	 * separately, keeping the artist tooling off the rendered artwork).
	 *
	 *   canvas   → absolute x/y/w/h + rotation (free placement)
	 *   flow/doc → in-flow block, full width, natural height (auto-stack)
	 */
	import type { CanvasNode } from '../document';
	import type { LayoutMode } from '../document';
	import type { MenuDataSource } from '../data';

	import TextNodeView from './nodes/TextNodeView.svelte';
	import BannerNodeView from './nodes/BannerNodeView.svelte';
	import ShapeNodeView from './nodes/ShapeNodeView.svelte';
	import ImageNodeView from './nodes/ImageNodeView.svelte';
	import FoodItemNodeView from './nodes/FoodItemNodeView.svelte';
	import FoodGridNodeView from './nodes/FoodGridNodeView.svelte';
	import SectionNodeView from './nodes/SectionNodeView.svelte';

	export let node: CanvasNode;
	export let mode: LayoutMode;
	export let data: MenuDataSource;
	/** Frame width in design px — forwarded to type-scaling nodes. */
	export let frameWidth = 1080;

	$: positioned = mode === 'canvas';
	$: style = positioned
		? `position:absolute;left:${node.x}px;top:${node.y}px;width:${node.w}px;height:${node.h}px;` +
			`z-index:${node.z};transform:rotate(${node.rotation}deg);transform-origin:center`
		: 'position:relative;width:100%';
</script>

{#if node.visible}
	<div class="node" data-node-id={node.id} {style}>
		{#if node.type === 'text'}
			<TextNodeView {node} {frameWidth} />
		{:else if node.type === 'banner'}
			<BannerNodeView {node} />
		{:else if node.type === 'shape'}
			<ShapeNodeView {node} />
		{:else if node.type === 'image'}
			<ImageNodeView {node} />
		{:else if node.type === 'foodItem'}
			<FoodItemNodeView {node} {data} />
		{:else if node.type === 'foodGrid'}
			<FoodGridNodeView {node} {data} />
		{:else if node.type === 'section'}
			<SectionNodeView {node} />
		{/if}
	</div>
{/if}
