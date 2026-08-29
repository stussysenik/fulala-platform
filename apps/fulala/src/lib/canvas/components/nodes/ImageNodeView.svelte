<script lang="ts">
	/**
	 * Image node — a placed picture. `url` is resolved upstream (a Convex
	 * storageId → URL resolver in the live app; a direct URL in tests/export),
	 * keeping this component backend-agnostic.
	 */
	import type { ImageNode } from '../../document';
	export let node: ImageNode;
</script>

<div class="image-node" style:border-radius={`${node.radius}px`}>
	{#if node.url}
		<img src={node.url} alt="" style:object-fit={node.fit} />
	{:else}
		<div class="image-empty">no image</div>
	{/if}
</div>

<style>
	.image-node {
		width: 100%;
		height: 100%;
		overflow: hidden;
		background: #f1efe9;
	}
	img {
		width: 100%;
		height: 100%;
		display: block;
	}
	.image-empty {
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		font: 500 14px 'DM Mono', monospace;
		color: #b6b1a6;
		letter-spacing: 0.06em;
	}
</style>
