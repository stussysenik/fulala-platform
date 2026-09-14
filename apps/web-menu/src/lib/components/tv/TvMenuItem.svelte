<script lang="ts">
	import AllergenBadge from '../AllergenBadge.svelte';
	import BilingualName from '../atoms/BilingualName.svelte';
	import ItemPhoto from '../atoms/ItemPhoto.svelte';
	import PriceTag from '../atoms/PriceTag.svelte';
	import { t, lang } from '$lib/i18n/store';
	import type { Doc } from '../../../../convex/_generated/dataModel';

	export let item: Doc<'menuItems'>;

	// Per-page display overrides (set from the page's saved settings).
	// Default to `true` so a page with no saved settings behaves exactly as before.
	export let showImages: boolean = true;
	export let showChinese: boolean = true;
	export let showAllergens: boolean = true;
	export let layout: 'list' | 'bento' = 'list';

	// Serving style: explicit field from DB, fallback to keyword detection.
	// Always shown so customers know exactly what they're getting.
	function servingStyle(item: Doc<'menuItems'>): string | null {
		if (item.servingStyle) return item.servingStyle;
		const text = `${item.name} ${item.nameLocal ?? ''} ${item.description ?? ''}`.toLowerCase();
		if (/dry|tossed|such[ée]|干拌/.test(text)) return 'dry';
		if (/broth|pol[ée]vka|v[ý]var|汤|soup/.test(text)) return 'soup';
		if (/rice bowl|rýžov[áé]|miska|/.test(text)) return 'bowl';
		return null;
	}

	$: style = servingStyle(item);

	// i18n labels for serving styles — always visible for clarity
	const styleLabels: Record<string, { cs: string; en: string; icon: string }> = {
		soup: { cs: 'v polévce', en: 'in broth', icon: '🍜' },
		dry: { cs: 'suché / dry', en: 'dry tossed', icon: '🥢' },
		bowl: { cs: 'rýžová miska', en: 'rice bowl', icon: '🍚' },
		steamed: { cs: 'parené', en: 'steamed', icon: '♨️' },
		drink: { cs: 'nápoj', en: 'drink', icon: '🥤' },
		snack: { cs: 'snack', en: 'snack', icon: '🍢' },
	};

	$: styleLabel = style ? styleLabels[style] : null;
</script>

<article class="tv-item" class:bento={layout === 'bento'} data-available={item.isAvailable}>
	{#if showImages && item.imageUrl}
		<ItemPhoto src={item.imageUrl} alt={item.name} />
	{/if}

	<div class="tv-item-body">
		<div class="tv-item-top">
			<div class="tv-item-names">
				{#if item.itemCode}
					<span class="tv-item-code">{item.itemCode}</span>
				{/if}
			<BilingualName
				name={item.name}
				nameLocal={item.nameLocal}
				nameChinese={item.nameChinese}
				emoji={item.signatureEmoji}
				{showChinese}
				quantity={item.quantity}
				size={item.size}
				portionGrams={item.portionGrams}
			/>
			{#if styleLabel}
				<span class="tv-serving-style" class:tv-serving-soup={style === 'soup'} class:tv-serving-dry={style === 'dry'} class:tv-serving-bowl={style === 'bowl'} class:tv-serving-steamed={style === 'steamed'} class:tv-serving-drink={style === 'drink'} class:tv-serving-snack={style === 'snack'}>
					<span class="tv-serving-icon" aria-hidden="true">{styleLabel.icon}</span>
					<span class="tv-serving-text">{$lang === 'cs' ? styleLabel.cs : styleLabel.en}</span>
				</span>
			{/if}
			</div>

			<PriceTag price={item.price} priceTiers={item.priceTiers} optionGroups={item.optionGroups} />
		</div>

		{#if (showAllergens && item.allergenCodes && item.allergenCodes.length > 0) || item.isFeatured || item.isSweet || item.isGlutenFree}
			<div class="tv-item-meta">
				{#if showAllergens && item.allergenCodes && item.allergenCodes.length > 0}
					<span class="tv-allergen-codes">
						{#each item.allergenCodes as code}
							<AllergenBadge {code} />
						{/each}
					</span>
				{/if}
				{#if item.isFeatured}
					<span class="tv-tag tv-tag-featured">{$t.tvTagFeatured}</span>
				{/if}
				{#if item.isSweet}
					<span class="tv-tag tv-tag-sweet">{$t.tvTagSweet}</span>
				{/if}
				{#if item.isGlutenFree}
					<span class="tv-tag tv-tag-gf">{$t.tvTagGlutenFree}</span>
				{/if}
			</div>
		{/if}
	</div>

	{#if !item.isAvailable}
		<div class="tv-item-unavailable">{$t.tvSoldOut}</div>
	{/if}
</article>

<style>
	.tv-item {
		display: flex;
		align-items: flex-start;
		gap: 20px;
		padding: var(--tv-item-padding, 16px) 0;
		border-bottom: 1px solid var(--color-border, #E8E8E4);
		position: relative;
		flex-shrink: 0;
	}

	.tv-item:last-child {
		border-bottom: none;
	}

	.tv-item.bento {
		flex-direction: column;
		align-items: stretch;
		gap: 12px;
		padding: var(--tv-item-padding, 16px);
		border: 1px solid var(--color-border, #E8E8E4);
		border-bottom: 1px solid var(--color-border, #E8E8E4);
		border-radius: 12px;
		background: var(--color-bg, #fff);
	}
	.tv-item.bento :global(.item-photo) {
		width: 100%;
		max-height: var(--tv-bento-photo-size, 260px);
		object-fit: cover;
		border-radius: 8px;
	}

	.tv-item[data-available="false"] {
		opacity: 0.4;
	}

	.tv-item-body {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 12px;
	}

	.tv-item-top {
		display: grid;
		grid-template-columns: 1fr var(--tv-price-col-width, 200px);
		gap: 16px;
		align-items: start;
	}

	.tv-item-names {
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: var(--tv-name-gap, 10px);
	}

	.tv-item-code {
		font-family: var(--font-price, 'DM Mono', monospace);
		font-size: max(24px, calc(var(--tv-quantity-size, 24px) * var(--tv-fit-scale, 1)));
		font-weight: 600;
		color: var(--color-accent, #E83636);
		line-height: 1;
		letter-spacing: 0.02em;
	}

	.tv-serving-style {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		font-family: var(--font-body, 'Inter', sans-serif);
		font-size: max(24px, calc(var(--tv-quantity-size, 24px) * var(--tv-fit-scale, 1)));
		font-weight: 600;
		line-height: var(--tv-line-height-body, 1.35);
		padding: 4px 12px;
		border-radius: 8px;
		background: var(--color-surface, #f5f5f5);
	}

	.tv-serving-icon {
		font-size: 1.1em;
	}

	.tv-serving-text {
		white-space: nowrap;
	}

	.tv-serving-soup {
		color: #166534;
		background: #dcfce7;
	}

	.tv-serving-dry {
		color: #92400e;
		background: #fef3c7;
	}

	.tv-serving-bowl {
		color: #1e40af;
		background: #dbeafe;
	}

	.tv-serving-steamed {
		color: #9a3412;
		background: #fed7aa;
	}

	.tv-serving-drink {
		color: #5b21b6;
		background: #ede9fe;
	}

	.tv-serving-snack {
		color: #831843;
		background: #fce7f3;
	}

	.tv-item-meta {
		display: flex;
		align-items: center;
		gap: 12px;
		min-height: 44px;
	}

	.tv-allergen-codes {
		display: inline-flex;
		gap: 6px;
		flex-wrap: wrap;
		align-items: center;
	}

	/* Scale up the reused AllergenBadge component */
	.tv-allergen-codes :global(.allergen-badge) {
		min-width: var(--tv-allergen-badge-size, 36px);
		height: var(--tv-allergen-badge-size, 36px);
		font-size: max(24px, calc(var(--tv-allergen-size, 24px) * var(--tv-fit-scale, 1)));
		border-width: 2px;
	}

	.tv-tag {
		display: inline-block;
		padding: 6px 16px;
		border-radius: 16px;
		font-size: max(24px, calc(var(--tv-tag-size, 24px) * var(--tv-fit-scale, 1)));
		font-family: var(--font-body, 'Inter', sans-serif);
		font-weight: 600;
		letter-spacing: 0.03em;
		text-transform: uppercase;
	}

	.tv-tag-featured {
		background: color-mix(in srgb, var(--color-accent, #E83636) 12%, transparent);
		color: var(--color-accent, #E83636);
	}

	.tv-tag-sweet {
		background: color-mix(in srgb, #D4A76A 15%, transparent);
		color: #8B6914;
	}

	.tv-tag-gf {
		background: color-mix(in srgb, var(--color-available, #2d5016) 12%, transparent);
		color: var(--color-available, #2d5016);
	}

	.tv-item-unavailable {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		font-family: var(--font-body, 'Inter', sans-serif);
		font-size: var(--tv-tag-size, 24px);
		font-weight: 700;
		color: var(--color-unavailable, #dc2626);
		text-transform: uppercase;
		letter-spacing: 0.08em;
		background: rgba(255, 255, 255, 0.9);
		padding: 8px 20px;
		border-radius: 8px;
	}
</style>
