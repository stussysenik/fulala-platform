<script lang="ts">
	/**
	 * FoodCard — presentational dish card shared by the food-item and food-grid
	 * nodes. Pure props (a resolved MenuItemView), so it renders identically in
	 * the editor, on the TV, and in an export. Reproduces the current TV look:
	 * photo, bilingual name + Chinese, price, allergen codes.
	 */
	import type { MenuItemView } from '../../data';

	export let item: MenuItemView;
	export let showPhoto = true;
	export let showPrice = true;
	export let showChinese = true;
	export let photoSize: 's' | 'm' | 'l' = 'm';
	/** Dotted leader between name and price (printed-menu list style). */
	export let leader = false;
	/** Picture-only wall: just the photo, fills its cell, no text. */
	export let photosOnly = false;

	const PHOTO_PX = { s: 120, m: 180, l: 240 } as const;
</script>

{#if photosOnly}
	<div class="photo-tile">
		{#if item.imageUrl}
			<img src={item.imageUrl} alt="" />
		{:else}
			<span class="photo-empty">—</span>
		{/if}
	</div>
{:else}
<div class="food-card">
	{#if showPhoto}
		<div class="photo" style:width={`${PHOTO_PX[photoSize]}px`} style:height={`${PHOTO_PX[photoSize]}px`}>
			{#if item.imageUrl}
				<img src={item.imageUrl} alt="" />
			{:else}
				<span class="photo-empty">—</span>
			{/if}
		</div>
	{/if}
	<div class="body">
		<div class="names">
			<span class="name">{item.nameLocal || item.name}</span>
			{#if item.nameLocal && item.nameLocal !== item.name}
				<span class="name-en">{item.name}</span>
			{/if}
			{#if showChinese && item.nameChinese}
				<span class="name-zh">{item.nameChinese}</span>
			{/if}
		</div>
		{#if item.allergenCodes && item.allergenCodes.length}
			<div class="allergens">{item.allergenCodes.join(' · ')}</div>
		{/if}
	</div>
	<div class="spacer" class:leader-dots={leader} aria-hidden="true"></div>
	{#if showPrice}
		<div class="price">{item.price}</div>
	{/if}
</div>
{/if}

<style>
	.photo-tile {
		width: 100%;
		aspect-ratio: 1;
		border-radius: 12px;
		overflow: hidden;
		background: #f1efe9;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.photo-tile img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.food-card {
		display: flex;
		align-items: center;
		gap: 20px;
		padding: 16px;
		border-radius: 12px;
	}
	.photo {
		flex-shrink: 0;
		border-radius: 12px;
		overflow: hidden;
		background: #f1efe9;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	.photo img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.photo-empty {
		color: #c8c3b8;
		font-size: 32px;
	}
	.body {
		flex: 0 1 auto;
		min-width: 0;
	}
	.spacer {
		flex: 1 1 auto;
		align-self: stretch;
		min-width: 16px;
	}
	/* Dotted leader sits on the baseline of the name row. */
	.leader-dots {
		align-self: auto;
		margin-bottom: 12px;
		border-bottom: 2px dotted color-mix(in srgb, var(--color-text, #2c2c2c) 35%, transparent);
	}
	.names {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.name {
		font-family: var(--font-display, 'Cormorant Garamond', serif);
		font-size: 40px;
		font-weight: 600;
		color: var(--color-text, #2c2c2c);
		line-height: 1.1;
	}
	.name-en {
		font-family: var(--font-body, 'Inter', sans-serif);
		font-size: 28px;
		color: var(--color-text-muted, #6b6b6b);
	}
	.name-zh {
		font-size: 30px;
		color: var(--color-text-muted, #6b6b6b);
	}
	.allergens {
		margin-top: 6px;
		font-family: 'DM Mono', monospace;
		font-size: 22px;
		color: #9a958b;
	}
	.price {
		flex-shrink: 0;
		font-family: 'DM Mono', monospace;
		font-size: 44px;
		font-weight: 500;
		color: var(--color-accent, #e83636);
	}
</style>
