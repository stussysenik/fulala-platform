<script lang="ts">
	/**
	 * Atom: price column — multi-tier rows ("6ks 179 Kč"), multi-variant
	 * ranges ("from 309 Kč"), or a single price.
	 *
	 * Layer rule: atoms never fetch data; props in, markup out. Extracted
	 * verbatim from TvMenuItem — same classes, same CSS variables — so the
	 * live TV pages keep rendering pixel-identically.
	 */
	export let price: number;
	export let priceTiers: { quantity: string; price: number }[] | undefined = undefined;
	export let optionGroups: { key: string; label?: string; values: string[]; required?: boolean; multi?: boolean }[] | undefined = undefined;

	$: hasTiers = priceTiers !== undefined && priceTiers.length > 0;
	$: hasOptions = optionGroups !== undefined && optionGroups.length > 0 && optionGroups[0].values.length > 0;

	// Parse prices from option values like "Pork / Vepřové — 319 Kč"
	$: optionPrices = hasOptions
		? optionGroups![0].values.map((v) => {
				const match = v.match(/—\s*(\d+)\s*Kč/);
				return match ? parseInt(match[1], 10) : price;
			})
		: [];
	$: minPrice = optionPrices.length > 0 ? Math.min(...optionPrices) : price;
	$: maxPrice = optionPrices.length > 0 ? Math.max(...optionPrices) : price;
	$: isRange = maxPrice > minPrice;

	function formatPrice(value: number): string {
		return `${value} Kč`;
	}
</script>

<div class="tv-item-price-col" class:tv-item-tiers={hasTiers || hasOptions}>
	{#if hasTiers && priceTiers}
		{#each priceTiers as tier}
			<div class="tv-tier-row">
				<span class="tv-tier-quantity">{tier.quantity}</span>
				<span class="tv-tier-price">{formatPrice(tier.price)}</span>
			</div>
		{/each}
	{:else if hasOptions}
		{#if isRange}
			<span class="tv-item-price">{formatPrice(minPrice)}<span class="tv-price-range">–{maxPrice}</span></span>
		{:else}
			<span class="tv-item-price">{formatPrice(minPrice)}</span>
		{/if}
		{#each optionGroups![0].values as opt}
			<span class="tv-option-row">{opt}</span>
		{/each}
	{:else}
		<span class="tv-item-price">{formatPrice(price)}</span>
	{/if}
</div>

<style>
.tv-item-price-col {
	display: flex;
	flex-direction: column;
	align-items: flex-end;
	justify-content: flex-start;
	flex-shrink: 0;
	gap: 4px;
}

.tv-item-price {
	font-family: var(--font-price, 'DM Mono', monospace);
	font-size: max(24px, calc(var(--tv-price-size, 48px) * var(--tv-fit-scale, 1)));
	font-weight: 600;
	color: var(--color-price, #16a34a);
	font-variant-numeric: tabular-nums;
	white-space: nowrap;
	line-height: var(--tv-line-height-price, 1.1);
}

.tv-price-range {
	font-size: 0.8em;
	opacity: 0.8;
}

.tv-option-row {
	font-family: var(--font-body, 'Inter', sans-serif);
	font-size: max(24px, calc(var(--tv-tier-quantity-size, 24px) * var(--tv-fit-scale, 1)));
	color: var(--color-text-muted, #6B6B6B);
	white-space: nowrap;
	line-height: var(--tv-line-height-body, 1.35);
}

.tv-item-tiers {
	gap: 6px;
}

.tv-tier-row {
	display: flex;
	align-items: baseline;
	gap: 8px;
	white-space: nowrap;
}

.tv-tier-quantity {
	font-family: var(--font-body, 'Inter', sans-serif);
	font-size: max(24px, calc(var(--tv-tier-quantity-size, 24px) * var(--tv-fit-scale, 1)));
	color: var(--color-text-muted, #6B6B6B);
	min-width: 4ch;
	text-align: right;
}

.tv-tier-price {
	font-family: var(--font-price, 'DM Mono', monospace);
	font-size: max(24px, calc(var(--tv-tier-price-size, 32px) * var(--tv-fit-scale, 1)));
	font-weight: 600;
	color: var(--color-price, #16a34a);
	font-variant-numeric: tabular-nums;
	white-space: nowrap;
	line-height: var(--tv-line-height-price, 1.1);
}
</style>
