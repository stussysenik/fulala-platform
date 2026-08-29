<script lang="ts">
	/** Banner node — bilingual announcement strip; mirrors the TV TextBanner look. */
	import type { BannerNode } from '../../document';

	export let node: BannerNode;
	$: showLocal = node.textLocal && node.textLocal !== node.text;
</script>

<div class="banner" class:accent={node.variant === 'accent'}>
	<p class="banner-text">
		{node.textLocal || node.text}
		{#if showLocal}<span class="banner-en">/ {node.text}</span>{/if}
	</p>
</div>

<style>
	.banner {
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 20px 24px;
		border-radius: 12px;
		text-align: center;
		box-sizing: border-box;
	}
	.accent {
		border: 2px solid color-mix(in srgb, var(--color-accent, #e83636) 40%, transparent);
		background: color-mix(in srgb, var(--color-accent, #e83636) 6%, transparent);
	}
	.banner-text {
		font-family: var(--font-body, 'Inter', sans-serif);
		font-size: 36px;
		font-weight: 600;
		color: var(--color-text, #2c2c2c);
		line-height: 1.3;
		margin: 0;
	}
	.banner-en {
		font-weight: 400;
		color: var(--color-text-muted, #6b6b6b);
	}
</style>
