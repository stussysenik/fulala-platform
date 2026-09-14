<script lang="ts">
	/**
	 * Atom: bilingual item name — Czech primary, Chinese, English secondary.
	 *
	 * Layer rule (atoms → sections → pages): an atom never fetches data;
	 * props in, markup out. Extracted verbatim from TvMenuItem so existing TV
	 * pages and new composed sections render names identically.
	 */
	export let name: string;
	export let nameLocal: string | undefined = undefined;
	export let nameChinese: string | undefined = undefined;
	export let showChinese: boolean = true;
	// Signature-ingredient emoji, rendered as a fixed leading badge so it stays
	// out of the name text (never wraps mid-string on the rotated signage).
	export let emoji: string | undefined = undefined;
	// Portion size (e.g. "6 pcs"), rendered as a muted line under the name.
	export let quantity: string | undefined = undefined;
	// Structured size (replaces quantity when present): { value: 6, unit: "ks" }
	export let size: { value: number; unit: string } | undefined = undefined;
	// Approximate weight in grams for portion awareness.
	export let portionGrams: number | undefined = undefined;

	// Czech-first display: nameLocal is primary when present; the English
	// name drops to the secondary line unless it would duplicate the primary.
	$: primaryName = nameLocal || name;
	$: secondaryName = nameLocal && nameLocal !== name ? name : '';
</script>

<div class="tv-name-line">
	{#if emoji}<span class="tv-item-emoji" aria-hidden="true">{emoji}</span>{/if}
	<h3 class="tv-item-name">{primaryName}</h3>
</div>
{#if secondaryName}
	<p class="tv-item-secondary">{secondaryName}</p>
{/if}
{#if showChinese && nameChinese}
	<span class="tv-item-chinese">{nameChinese}</span>
{/if}
{#if size}
	<span class="tv-item-quantity">{size.value} {size.unit}</span>
{:else if quantity}
	<span class="tv-item-quantity">{quantity}</span>
{/if}
{#if portionGrams}
	<span class="tv-item-portion">{portionGrams} g</span>
{/if}

<style>
.tv-name-line {
	display: flex;
	align-items: baseline;
	gap: 12px;
}

.tv-item-emoji {
	flex-shrink: 0;
	font-size: max(24px, calc(var(--tv-item-name-size, 40px) * var(--tv-fit-scale, 1)));
	line-height: var(--tv-line-height-name, 1.35);
}

.tv-item-name {
	flex: 1;
	min-width: 0;
	font-family: var(--font-body, 'Inter', sans-serif);
	font-size: max(24px, calc(var(--tv-item-name-size, 40px) * var(--tv-fit-scale, 1)));
	font-weight: 600;
	color: var(--color-text, #2C2C2C);
	line-height: var(--tv-line-height-name, 1.35);
	/* No line-clamp: the locked page must show the full name. Overflow is
	   handled by scaling the whole composition to fit (autofit), never by
	   truncating an item's text. */
}

.tv-item-secondary {
	font-family: var(--font-body, 'Inter', sans-serif);
	font-size: max(24px, calc(var(--tv-item-name-secondary, 28px) * var(--tv-fit-scale, 1)));
	font-weight: 400;
	color: var(--color-text-muted, #6B6B6B);
	line-height: var(--tv-line-height-body, 1.35);
}

.tv-item-chinese {
	font-size: max(24px, calc(var(--tv-chinese-size, 28px) * var(--tv-fit-scale, 1)));
	color: var(--color-text-muted, #6B6B6B);
	font-weight: 400;
	line-height: var(--tv-line-height-body, 1.35);
}

.tv-item-quantity {
	font-family: var(--font-body, 'Inter', sans-serif);
	font-size: max(24px, calc(var(--tv-quantity-size, 24px) * var(--tv-fit-scale, 1)));
	color: var(--color-text-muted, #6B6B6B);
	font-weight: 400;
	line-height: var(--tv-line-height-body, 1.35);
}

.tv-item-portion {
	font-family: var(--font-body, 'Inter', sans-serif);
	font-size: max(24px, calc(var(--tv-quantity-size, 24px) * var(--tv-fit-scale, 1)));
	color: var(--color-text-muted, #6B6B6B);
	font-weight: 400;
	line-height: var(--tv-line-height-body, 1.35);
	opacity: 0.8;
}
</style>
