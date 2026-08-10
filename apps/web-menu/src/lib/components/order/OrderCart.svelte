<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import {
		localCart,
		cartTax,
		cartTotal,
		cartItemCount,
		updateCartItemQuantity,
		updateCartItemNote,
		removeFromCart,
		formatModifiers,
	} from '$lib/stores/order';
	import PriceDisplay from '../PriceDisplay.svelte';
	import { splitBill } from '$lib/domain/billSplit';
	import { t } from '$lib/i18n/store';

	export let isOpen: boolean = false;
	/** Items the kitchen switched off since they went in the cart, already named
	 *  in the guest's language. Empty is the normal case. */
	export let soldOut: string[] = [];

	// Split the bill between friends: whole-crown shares, remainder visibly
	// on the first people. Person chips over arithmetic — show, don't explain.
	let splitCount = 1;
	$: shares = splitBill($cartTotal, splitCount);
	const FRIEND_EMOJI = ['🧑', '👩', '🧔', '👱', '👵', '🧒', '👨‍🦱', '👩‍🦰', '🧓', '👦', '👧', '🧑‍🦳'];

	const dispatch = createEventDispatcher<{
		close: void;
		checkout: void;
	}>();

	function handleClose() {
		dispatch('close');
	}

	function handleCheckout() {
		dispatch('checkout');
	}
</script>

{#if isOpen}
	<div class="cart-backdrop" on:click={handleClose} on:keydown={(e) => e.key === 'Escape' && handleClose()}>
		<aside class="cart-panel" on:click|stopPropagation role="dialog" aria-modal="true">
			<header class="cart-header">
				<h2>{$t.orderCartTitle}</h2>
				<button class="close-btn" on:click={handleClose} aria-label={$t.orderClose}>
					&times;
				</button>
			</header>

			{#if $localCart.length === 0}
				<div class="cart-empty">
					<svg class="empty-icon" viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.2 6h13.4" />
					<circle cx="9" cy="20" r="1.5" />
					<circle cx="18" cy="20" r="1.5" />
				</svg>
					<p>{$t.orderEmpty}</p>
					<p class="empty-hint">{$t.orderEmptyHint}</p>
				</div>
			{:else}
				<div class="cart-items">
					{#each $localCart as item, index (index)}
						<div class="cart-item" style:animation-delay="{index * 50}ms">
							<div class="item-details">
								<h4 class="item-name">{item.name}</h4>
								{#if item.selectedModifiers}
									{@const modifierText = formatModifiers(item.selectedModifiers)}
									{#if modifierText}
										<p class="item-modifiers">{modifierText}</p>
									{/if}
								{/if}
								<p class="item-price">
									<PriceDisplay price={item.unitPrice} />
									{$t.orderEach}
								</p>
								<input
									class="item-note"
									type="text"
									value={item.note ?? ''}
									maxlength="120"
									placeholder={$t.orderItemNotePlaceholder}
									aria-label="{$t.orderItemNoteAria} {item.name}"
									on:input={(e) => updateCartItemNote(index, e.currentTarget.value)}
								/>
							</div>

							<div class="item-actions">
								<div class="quantity-controls">
									<button
										class="qty-btn"
										on:click={() => updateCartItemQuantity(index, item.quantity - 1)}
										aria-label={$t.orderDecreaseQty}
									>
										-
									</button>
									<span class="qty-value">{item.quantity}</span>
									<button
										class="qty-btn"
										on:click={() => updateCartItemQuantity(index, item.quantity + 1)}
										aria-label="Increase quantity"
									>
										+
									</button>
								</div>
								<div class="item-total">
									<PriceDisplay price={item.unitPrice * item.quantity} />
								</div>
								<button
									class="remove-btn"
									on:click={() => removeFromCart(index)}
									aria-label="Remove item"
								>
									<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
										<path d="M4 7h16M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M6 7l1 13a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-13" />
									</svg>
								</button>
							</div>
						</div>
					{/each}
				</div>

				<div class="cart-summary">
					<div class="summary-row total">
						<span>Celkem · Total ({$cartItemCount})</span>
						<span class="total-price"><PriceDisplay price={$cartTotal} /></span>
					</div>
					<div class="summary-row vat-note">
						<span>včetně DPH 12 % · incl. VAT</span>
						<span><PriceDisplay price={$cartTax} /></span>
					</div>

					<div class="split-row">
						<span class="split-label">Split with friends</span>
						<div class="split-stepper">
							<button
								class="qty-btn"
								disabled={splitCount <= 1}
								on:click={() => (splitCount = Math.max(1, splitCount - 1))}
								aria-label="Fewer people">-</button
							>
							<span class="qty-value">{splitCount === 1 ? '—' : splitCount}</span>
							<button
								class="qty-btn"
								disabled={splitCount >= 12}
								on:click={() => (splitCount = Math.min(12, splitCount + 1))}
								aria-label="More people">+</button
							>
						</div>
					</div>
					{#if splitCount >= 2}
						<div class="split-shares" aria-label="Per-person amounts">
							{#each shares as share, i (i)}
								<div class="split-person">
									<span class="split-face">{FRIEND_EMOJI[i % FRIEND_EMOJI.length]}</span>
									<span class="split-amount">{share} Kč</span>
								</div>
							{/each}
						</div>
					{/if}
				</div>

				<footer class="cart-footer">
					{#if soldOut.length > 0}
						<p class="sold-out" role="alert">
							<strong>{$t.orderUnavailableTitle}</strong>
							{soldOut.join(', ')}
							<span class="sold-out-help">{$t.orderUnavailableHelp}</span>
						</p>
					{/if}
					<button class="checkout-btn" on:click={handleCheckout}>
						Proceed to Checkout
					</button>
				</footer>
			{/if}
		</aside>
	</div>
{/if}

<!-- Floating cart button (when cart has items) -->
{#if !isOpen && $cartItemCount > 0}
	<button
		class="cart-fab"
		on:click={() => dispatch('close')}
		aria-label="Open cart with {$cartItemCount} items"
	>
		<svg class="cart-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
			<path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.2 6h13.4" />
			<circle cx="9" cy="20" r="1.5" />
			<circle cx="18" cy="20" r="1.5" />
		</svg>
		<span class="cart-count">{$cartItemCount}</span>
		<span class="cart-total"><PriceDisplay price={$cartTotal} /></span>
	</button>
{/if}

<style>
	.cart-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.5);
		z-index: 1000;
	}

	.cart-panel {
		position: fixed;
		top: 0;
		right: 0;
		bottom: 0;
		width: 100%;
		max-width: 400px;
		background: var(--color-surface, white);
		display: flex;
		flex-direction: column;
		animation: slideIn var(--anim-duration-page, 800ms) var(--anim-ease-enter, cubic-bezier(0.34, 1.56, 0.64, 1));
		box-shadow: -4px 0 24px rgba(0, 0, 0, 0.15);
	}

	@keyframes slideIn {
		from {
			transform: translateX(100%);
			opacity: 0;
		}
		to {
			transform: translateX(0);
			opacity: 1;
		}
	}

	.cart-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: var(--space-4, 1rem);
		border-bottom: 1px solid var(--color-border, #e5e5e5);
	}

	.cart-header h2 {
		font-size: var(--text-xl, 1.25rem);
		font-weight: 600;
		margin: 0;
	}

	.close-btn {
		width: 36px;
		height: 36px;
		border: none;
		background: rgba(0, 0, 0, 0.1);
		border-radius: 50%;
		font-size: 24px;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
		transition:
			background-color var(--anim-duration-quick, 200ms) ease,
			transform var(--anim-duration-quick, 200ms) var(--anim-ease-spring, ease);
	}

	.close-btn:hover {
		background: rgba(0, 0, 0, 0.2);
		transform: scale(1.1) rotate(90deg);
	}

	.close-btn:active {
		transform: scale(0.95) rotate(90deg);
	}

	.cart-empty {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		padding: var(--space-6, 2rem);
		text-align: center;
	}

	.empty-icon {
		margin-bottom: var(--space-3, 0.75rem);
		opacity: 0.4;
		color: var(--color-text-muted, #999);
	}

	.cart-empty p {
		margin: 0;
		color: var(--color-text-muted, #666);
	}

	.empty-hint {
		font-size: var(--text-sm, 0.875rem);
		margin-top: var(--space-1, 0.25rem) !important;
	}

	.cart-items {
		flex: 1;
		overflow-y: auto;
		padding: var(--space-3, 0.75rem);
	}

	.cart-item {
		display: flex;
		justify-content: space-between;
		gap: var(--space-3, 0.75rem);
		padding: var(--space-3, 0.75rem);
		background: rgba(0, 0, 0, 0.02);
		border-radius: var(--radius-md, 8px);
		margin-bottom: var(--space-2, 0.5rem);
		animation: fadeInItem var(--anim-duration-normal, 400ms) var(--anim-ease-enter, ease) both;
	}

	@keyframes fadeInItem {
		from {
			opacity: 0;
			transform: translateY(10px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	.item-details {
		flex: 1;
		min-width: 0;
	}

	.item-name {
		font-size: var(--text-body, 1rem);
		font-weight: 600;
		margin: 0 0 var(--space-1, 0.25rem);
	}

	.item-modifiers {
		font-size: var(--text-xs, 0.75rem);
		color: var(--color-text-muted, #666);
		margin: 0 0 var(--space-1, 0.25rem);
	}

	.item-price {
		font-size: var(--text-sm, 0.875rem);
		color: var(--color-text-muted, #666);
		margin: 0;
	}

	.item-note {
		width: 100%;
		margin-top: var(--space-2, 0.5rem);
		padding: 6px 8px;
		font-size: var(--text-xs, 0.75rem);
		font-family: inherit;
		color: var(--color-text, #1a1a1a);
		background: var(--color-surface, #fff);
		border: 1px dashed var(--color-border, #e5e5e5);
		border-radius: var(--radius-sm, 6px);
	}

	.item-note::placeholder {
		color: var(--color-text-muted, #999);
	}

	.item-note:focus {
		outline: none;
		border-style: solid;
		border-color: var(--color-accent, #c45a3b);
	}

	.item-actions {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: var(--space-2, 0.5rem);
	}

	.quantity-controls {
		display: flex;
		align-items: center;
		gap: var(--space-1, 0.25rem);
		background: white;
		border: 1px solid var(--color-border, #e5e5e5);
		border-radius: 20px;
		padding: 2px;
	}

	.qty-btn {
		width: 24px;
		height: 24px;
		border: none;
		background: var(--color-accent, #c45a3b);
		color: white;
		border-radius: 50%;
		font-size: 14px;
		font-weight: bold;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.qty-value {
		min-width: 24px;
		text-align: center;
		font-weight: 600;
		font-size: var(--text-sm, 0.875rem);
	}

	.item-total {
		font-weight: 700;
		color: var(--color-price, #2d5016);
	}

	.remove-btn {
		border: none;
		background: transparent;
		cursor: pointer;
		padding: 4px;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--color-text-muted, #999);
		opacity: 0.6;
		transition: opacity 0.15s ease, color 0.15s ease;
	}

	.remove-btn:hover {
		opacity: 1;
		color: var(--color-unavailable, #dc2626);
	}

	.cart-summary {
		padding: var(--space-4, 1rem);
		border-top: 1px solid var(--color-border, #e5e5e5);
		background: rgba(0, 0, 0, 0.02);
	}

	/* Bill split — person chips, not arithmetic. */
	.split-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-top: var(--space-3, 0.75rem);
		padding-top: var(--space-3, 0.75rem);
		border-top: 1px dashed var(--color-border, #e5e5e5);
	}

	.split-label {
		font-size: var(--text-sm, 0.875rem);
		font-weight: 600;
		color: var(--color-text, #1a1a1a);
	}

	.split-stepper {
		display: flex;
		align-items: center;
		gap: var(--space-2, 0.5rem);
		background: rgba(0, 0, 0, 0.05);
		border-radius: var(--radius-md, 8px);
		padding: 2px;
	}

	.split-shares {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2, 0.5rem);
		margin-top: var(--space-3, 0.75rem);
	}

	.split-person {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		background: var(--color-surface, #fff);
		border: 1px solid var(--color-border, #e5e5e5);
		border-radius: var(--radius-md, 8px);
		padding: 6px 10px;
		min-width: 56px;
	}

	.split-face {
		font-size: 1.25rem;
		line-height: 1;
	}

	.split-amount {
		font-family: var(--font-price, 'DM Mono', monospace);
		font-size: var(--text-xs, 0.75rem);
		font-weight: 600;
		color: var(--color-text, #1a1a1a);
	}

	.summary-row {
		display: flex;
		justify-content: space-between;
		font-size: var(--text-sm, 0.875rem);
		color: var(--color-text-muted, #666);
		margin-bottom: var(--space-2, 0.5rem);
	}

	.summary-row.total {
		font-size: var(--text-lg, 1.125rem);
		font-weight: 700;
		color: var(--color-text, #1a1a1a);
		margin-top: var(--space-3, 0.75rem);
		padding-top: var(--space-3, 0.75rem);
		border-top: 1px solid var(--color-border, #e5e5e5);
		margin-bottom: 0;
	}

	.summary-row.vat-note {
		font-size: var(--text-xs, 0.75rem);
		color: var(--color-text-muted, #999);
		margin-top: var(--space-1, 0.25rem);
		margin-bottom: 0;
	}

	.total-price {
		color: var(--color-price, #2d5016);
	}

	.cart-footer {
		padding: var(--space-4, 1rem);
		border-top: 1px solid var(--color-border, #e5e5e5);
	}

	.sold-out {
		margin: 0 0 var(--space-3, 0.75rem);
		padding: var(--space-3, 0.75rem);
		border-radius: var(--radius-md, 8px);
		background: color-mix(in srgb, var(--color-accent, #c45a3b) 12%, transparent);
		color: var(--color-accent, #c45a3b);
		font-size: var(--text-sm, 0.875rem);
		line-height: 1.4;
	}

	.sold-out-help {
		display: block;
		margin-top: var(--space-1, 0.25rem);
		color: var(--color-text-muted, #6b6b6b);
	}

	.checkout-btn {
		width: 100%;
		padding: var(--space-4, 1rem);
		background: var(--color-accent, #c45a3b);
		color: white;
		border: none;
		border-radius: var(--radius-md, 8px);
		font-size: var(--text-lg, 1.125rem);
		font-weight: 600;
		cursor: pointer;
		position: relative;
		overflow: hidden;
		transition:
			transform var(--anim-duration-quick, 200ms) var(--anim-ease-enter, ease),
			box-shadow var(--anim-duration-quick, 200ms) ease;
	}

	.checkout-btn:hover {
		transform: scale(1.03);
		box-shadow:
			0 0 0 4px color-mix(in srgb, var(--color-accent, #c45a3b) 20%, transparent),
			0 8px 16px rgba(0, 0, 0, 0.15);
	}

	.checkout-btn:active {
		transform: scale(0.98);
	}

	/* Floating cart button */
	.cart-fab {
		position: fixed;
		bottom: var(--space-5, 1.5rem);
		right: var(--space-4, 1rem);
		display: flex;
		align-items: center;
		gap: var(--space-2, 0.5rem);
		padding: var(--space-3, 0.75rem) var(--space-4, 1rem);
		background: var(--color-accent, #c45a3b);
		color: white;
		border: none;
		border-radius: 30px;
		font-size: var(--text-body, 1rem);
		font-weight: 600;
		cursor: pointer;
		box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
		z-index: 100;
		transition: transform 0.15s ease;
	}

	.cart-fab:hover {
		transform: scale(1.05);
	}

	.cart-icon {
		flex-shrink: 0;
	}

	.cart-count {
		background: white;
		color: var(--color-accent, #c45a3b);
		width: 24px;
		height: 24px;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: var(--text-sm, 0.875rem);
	}

	@media (max-width: 480px) {
		.cart-panel {
			max-width: 100%;
		}
	}
</style>
