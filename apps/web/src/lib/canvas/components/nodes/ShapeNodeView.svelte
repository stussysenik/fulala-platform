<script lang="ts">
	/** Shape node — rect / ellipse / line. Decorative fills, dividers, accents. */
	import type { ShapeNode } from '../../document';
	export let node: ShapeNode;
</script>

{#if node.shape === 'line'}
	<div
		class="shape-line"
		style:background={node.stroke ?? node.fill ?? '#2c2c2c'}
		style:height={`${Math.max(1, node.strokeWidth || 2)}px`}
	></div>
{:else}
	<div
		class="shape-box"
		style:width="100%"
		style:height="100%"
		style:background={node.fill ?? 'transparent'}
		style:border={node.strokeWidth ? `${node.strokeWidth}px solid ${node.stroke ?? '#2c2c2c'}` : 'none'}
		style:border-radius={node.shape === 'ellipse' ? '50%' : `${node.radius}px`}
	></div>
{/if}

<style>
	.shape-line {
		width: 100%;
		align-self: center;
		border-radius: 999px;
	}
	.shape-box {
		box-sizing: border-box;
	}
</style>
