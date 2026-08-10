<script lang="ts">
	import { browser } from '$app/environment';
	import { get } from 'svelte/store';
	import { useQuery, useMutation } from '$lib/convex';
	import { api } from '../../../convex/_generated/api';
	import type { Doc } from '../../../convex/_generated/dataModel';

	import LayoutRenderer from '$lib/components/layouts/LayoutRenderer.svelte';
	import ModifierSelector from '$lib/components/modifiers/ModifierSelector.svelte';
	import { legacyToOptionGroups } from '$lib/domain/optionValidation';
	import OrderCart from '$lib/components/order/OrderCart.svelte';
	import OrderReceipt from '$lib/components/order/OrderReceipt.svelte';
	import OrderStatus from '$lib/components/order/OrderStatus.svelte';
	import { formatOrderNumber } from '$lib/domain/orderNumber';
	import PriceDisplay from '$lib/components/PriceDisplay.svelte';
	import LanguageToggle from '$lib/components/LanguageToggle.svelte';
	import { t, lang } from '$lib/i18n/store';
	import { capacityErrorFrom, itemLabel } from '$lib/domain/capacity';
	import type { Id } from '../../../convex/_generated/dataModel';

	import {
		orderSessionId,
		tableNumber,
		tableId,
		localCart,
		addToCart,
		clearCart,
		resetOrderSession,
		orderNotes,
		isSubmitting,
		orderSubmitted,
		cartItemCount,
		cartTotal,
	} from '$lib/stores/order';

	// One place that turns the current table binding into the mutation args, so a
	// scanned guest's order carries its tableId/source and a walk-up falls back to
	// "online". Used by both add paths below.
	function syncAddItem(item: {
		menuItemId: Id<'menuItems'>;
		name: string;
		quantity: number;
		unitPrice: number;
		selectedModifiers?: unknown;
	}) {
		if (!addItemMutation) return;
		addItemMutation({
			sessionId: $orderSessionId,
			item: item as never,
			tableId: $tableId ? ($tableId as Id<'tables'>) : undefined,
			tableNumber: $tableNumber || undefined,
			source: $tableId ? 'qr' : 'online',
		});
	}

	// Ordering kill switch: the page ships dark. `undefined` (still loading,
	// or the query failing) must read as OFF — orders may only flow once the
	// flag has affirmatively arrived as `true` from the server.
	const orderingEnabledQuery = browser ? useQuery(api.settings.getOrderingEnabled) : null;
	$: orderingEnabled = $orderingEnabledQuery === true;

	// Human daily order number ("Q47") once assigned at submit; before that (or for
	// a legacy order with no number) fall back to the stable createdAt-derived ref so
	// the tracker/receipt always show *something* identical across reloads.
	type OrderRef = {
		createdAt: number;
		dailyNumber?: number | null;
		dayKey?: string | null;
		source?: 'qr' | 'staff' | 'online' | null;
		channel?: 'main' | 'special' | null;
	};
	const orderLabel = (o: OrderRef | null | undefined): string => {
		if (o?.dailyNumber != null) {
			return formatOrderNumber(
				{
					dailyNumber: o.dailyNumber,
					dayKey: o.dayKey ?? undefined,
					source: o.source ?? undefined,
					channel: o.channel ?? undefined,
				},
				'sourced',
			);
		}
		return (o?.createdAt ?? Date.now()).toString(36).toUpperCase();
	};

	// Resilience: a refresh, locked phone, or dropped Wi-Fi must not strand a guest
	// who already ordered. On load, if the kitchen still holds this session's order,
	// bring them straight back to the live tracker instead of the menu. One-shot
	// (guarded) so "Start new order" can never resurrect a finished order.
	const latestOrderQuery = browser
		? useQuery(api.orders.getLatestForSession, { sessionId: $orderSessionId })
		: null;
	let restoreChecked = false;
	$: if (browser && !restoreChecked && latestOrderQuery && $latestOrderQuery !== undefined) {
		restoreChecked = true;
		const o = $latestOrderQuery;
		if (o && o.status === 'submitted') {
			orderNumber = orderLabel(o);
			orderTime = new Date(o.createdAt);
			$orderSubmitted = true;
			showStatus = true;
		}
	}

	// Keep the displayed number in sync with the live order: the daily number is
	// stamped server-side at submit, so it may land a tick after checkout returns.
	$: if (showStatus && latestOrderQuery && $latestOrderQuery?.dailyNumber != null) {
		orderNumber = orderLabel($latestOrderQuery);
	}

	// Convex mutations
	const addItemMutation = browser ? useMutation(api.orders.addItemToOrder) : null;
	const submitOrderMutation = browser ? useMutation(api.orders.submitOrder) : null;
	const updateTableMutation = browser ? useMutation(api.orders.updateTableNumber) : null;
	const updateNotesMutation = browser ? useMutation(api.orders.updateOrderNotes) : null;

	// UI state
	let selectedItem: Doc<'menuItems'> | null = null;
	let showModifierSelector = false;
	let showCart = false;
	// Items the server refused as sold out on the last submit, named for the cart.
	let soldOut: string[] = [];
	let showReceipt = false;
	// After submit the guest lands on the live status tracker (Milestone D); the
	// printable receipt is reachable from there, not the default surface.
	let showStatus = false;
	let orderNumber = '';
	let orderTime = new Date();
	// The submitted order's id — feeds the tamper-evident provenance chip on the receipt.
	let submittedOrderId: string | null = null;
	let showTableInput = false;

	// Handle item selection from layout
	function handleItemSelect(event: CustomEvent<{ item: Doc<'menuItems'>; quantity?: number }>) {
		const { item } = event.detail;

		// Open the sheet whenever the item offers ANY option groups — explicit
		// optionGroups or legacy modifiers/drinkOptions. Same conversion the
		// sheet and the server validation use, so an item with a required
		// group can never silently skip the sheet.
		const hasModifiers = legacyToOptionGroups(item).length > 0;

		if (hasModifiers) {
			selectedItem = item;
			showModifierSelector = true;
		} else {
			// Add directly to cart without modifiers
			addToCart({
				menuItemId: item._id,
				name: item.name,
				quantity: 1,
				unitPrice: item.price,
			});

			// Sync with server (carries the table binding)
			syncAddItem({
				menuItemId: item._id,
				name: item.name,
				quantity: 1,
				unitPrice: item.price,
			});
		}
	}

	// Handle adding item with modifiers
	function handleAddToOrder(
		event: CustomEvent<{
			item: Doc<'menuItems'>;
			quantity: number;
			selectedModifiers: any;
		}>
	) {
		const { item, quantity, selectedModifiers } = event.detail;

		addToCart({
			menuItemId: item._id,
			name: item.name,
			quantity,
			unitPrice: item.price,
			selectedModifiers,
		});

		// Sync with server (carries the table binding)
		syncAddItem({
			menuItemId: item._id,
			name: item.name,
			quantity,
			unitPrice: item.price,
			selectedModifiers,
		});

		showModifierSelector = false;
		selectedItem = null;
	}

	function handleCloseModifierSelector() {
		showModifierSelector = false;
		selectedItem = null;
	}

	function toggleCart() {
		showCart = !showCart;
	}

	async function handleCheckout() {
		if ($cartItemCount === 0) return;

		soldOut = [];
		$isSubmitting = true;

		try {
			// Update table number and notes if set
			if ($tableNumber && updateTableMutation) {
				await updateTableMutation({
					sessionId: $orderSessionId,
					tableNumber: $tableNumber,
				});
			}

			if ($orderNotes && updateNotesMutation) {
				await updateNotesMutation({
					sessionId: $orderSessionId,
					notes: $orderNotes,
				});
			}

			// Submit order — the cart is authoritative (quantities/notes edited after
			// "add" live only here), so send the final cart as the order of record.
			if (submitOrderMutation) {
				const items = get(localCart).map((i) => ({
					menuItemId: i.menuItemId,
					name: i.name,
					quantity: i.quantity,
					unitPrice: i.unitPrice,
					selectedModifiers: i.selectedModifiers,
					note: i.note,
				}));
				await submitOrderMutation({
					sessionId: $orderSessionId,
					items: items as never,
				});
			}

			// Order reference + timestamp from the server order (stable across reloads;
			// the reactive block above refreshes the number once it's stamped).
			const submitted = latestOrderQuery ? get(latestOrderQuery) : null;
			orderNumber = orderLabel(submitted);
			orderTime = new Date(submitted?.createdAt ?? Date.now());
			submittedOrderId = submitted?._id ?? null;
			$orderSubmitted = true;
			showCart = false;
			showStatus = true;
		} catch (error) {
			console.error('Failed to submit order:', error);
			// A capacity refusal names its items — show them on the cart, where the
			// guest can drop the line, instead of a modal that says nothing.
			const refusal = capacityErrorFrom(error);
			if (refusal) {
				soldOut = refusal.items.map((item) => itemLabel(item, $lang));
				showCart = true;
			} else {
				alert($t.orderSubmitError);
			}
		} finally {
			$isSubmitting = false;
		}
	}

	function handleNewOrder() {
		resetOrderSession();
		clearCart();
		$orderNotes = '';
		$orderSubmitted = false;
		showReceipt = false;
		showStatus = false;
	}

	function handleCloseReceipt() {
		showReceipt = false;
	}

	function handleTableNumberSubmit() {
		showTableInput = false;
		if ($tableNumber && updateTableMutation) {
			updateTableMutation({
				sessionId: $orderSessionId,
				tableNumber: $tableNumber,
			});
		}
	}
</script>

<svelte:head>
	<title>{$t.orderPageTitle} | Fulala</title>
	<meta name="description" content={$t.orderPageDescription} />
</svelte:head>

{#if !orderingEnabled}
	<div class="order-page coming-soon">
		<header class="order-header">
			<div class="header-content">
				<a href="/" class="logo">FULALA</a>
				<span class="order-badge">{$t.orderBadge}</span>
			</div>
			<LanguageToggle />
		</header>
		<main class="coming-soon-content">
			<p class="coming-soon-title">{$t.orderComingSoonTitle}</p>
			<p class="coming-soon-subtitle">{$t.orderComingSoonSubtitle}</p>
			<a href="/" class="coming-soon-link">{$t.orderComingSoonLink}</a>
		</main>
	</div>
{:else}
<div class="order-page">
	<header class="order-header">
		<div class="header-content">
			<a href="/" class="logo">FULALA</a>
			<span class="order-badge">{$t.orderBadge}</span>
		</div>

		<div class="header-actions">
			<LanguageToggle />

			{#if $tableNumber}
				<button class="table-badge" on:click={() => (showTableInput = true)}>
					{$t.orderTableShort} {$tableNumber}
				</button>
			{:else}
				<button class="set-table-btn" on:click={() => (showTableInput = true)}>
					{$t.orderSetTable}
				</button>
			{/if}

			<button class="cart-btn" on:click={toggleCart} aria-label={$t.orderOpenCart}>
				<svg class="cart-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
					<path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.2 6h13.4" />
					<circle cx="9" cy="20" r="1.5" />
					<circle cx="18" cy="20" r="1.5" />
				</svg>
				{#if $cartItemCount > 0}
					<span class="cart-badge">{$cartItemCount}</span>
				{/if}
			</button>
		</div>
	</header>

	{#if showTableInput}
		<div class="table-modal-backdrop" on:click={() => (showTableInput = false)}>
			<div class="table-modal" on:click|stopPropagation>
				<h3>{$t.orderTableModalTitle}</h3>
				<input
					type="text"
					bind:value={$tableNumber}
					placeholder={$t.orderTablePlaceholder}
					class="table-input"
					autofocus
					on:keydown={(e) => e.key === 'Enter' && handleTableNumberSubmit()}
				/>
				<div class="table-actions">
					<button class="btn cancel" on:click={() => (showTableInput = false)}>{$t.orderCancel}</button>
					<button class="btn confirm" on:click={handleTableNumberSubmit}>{$t.orderConfirm}</button>
				</div>
			</div>
		</div>
	{/if}

	<main class="order-content">
		<LayoutRenderer pageType="order" on:select={handleItemSelect} />
	</main>

	<!-- Floating cart summary -->
	{#if $cartItemCount > 0 && !showCart}
		<button class="cart-fab" on:click={toggleCart}>
			<svg class="fab-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
				<path d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.2 6h13.4" />
				<circle cx="9" cy="20" r="1.5" />
				<circle cx="18" cy="20" r="1.5" />
			</svg>
			<span class="fab-count">{$cartItemCount}</span>
			<span class="fab-divider"></span>
			<span class="fab-total">
				<PriceDisplay price={$cartTotal} />
			</span>
		</button>
	{/if}

	<!-- Modifier selector modal -->
	{#if selectedItem}
		<ModifierSelector
			item={selectedItem}
			isOpen={showModifierSelector}
			on:close={handleCloseModifierSelector}
			on:addToOrder={handleAddToOrder}
		/>
	{/if}

	<!-- Cart panel -->
	<OrderCart isOpen={showCart} {soldOut} on:close={toggleCart} on:checkout={handleCheckout} />

	<!-- Live order status (Milestone D) — keyed to the session so a fresh order
	     remounts on a new getLatestForSession subscription. -->
	{#if showStatus}
		{#key $orderSessionId}
			<OrderStatus
				{orderNumber}
				on:receipt={() => (showReceipt = true)}
				on:newOrder={handleNewOrder}
			/>
		{/key}
	{/if}

	<!-- Receipt modal (reachable from the status view) -->
	<OrderReceipt
		isOpen={showReceipt}
		{orderNumber}
		{orderTime}
		orderId={submittedOrderId}
		on:close={handleCloseReceipt}
		on:newOrder={handleNewOrder}
	/>
</div>
{/if}

<style>
	.coming-soon-content {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--space-2, 0.5rem);
		padding: var(--space-4, 1rem);
		text-align: center;
	}

	.coming-soon-title {
		font-size: 1.5rem;
		font-weight: 700;
		color: var(--color-text, #1a1a1a);
		margin: 0;
	}

	.coming-soon-subtitle {
		font-size: 1rem;
		color: var(--color-text-muted, #6b6b6b);
		margin: 0;
	}

	.coming-soon-link {
		margin-top: var(--space-4, 1rem);
		color: var(--color-accent, #e83636);
		text-decoration: underline;
		font-size: 0.95rem;
	}

	.order-page {
		min-height: 100vh;
		background: var(--color-bg, #faf9f7);
		display: flex;
		flex-direction: column;
	}

	.order-header {
		position: sticky;
		top: 0;
		z-index: 50;
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: var(--space-3, 0.75rem) var(--space-4, 1rem);
		background: var(--color-surface, white);
		border-bottom: 1px solid var(--color-border, #e5e5e5);
	}

	.header-content {
		display: flex;
		align-items: center;
		gap: var(--space-3, 0.75rem);
	}

	.logo {
		font-family: var(--font-headline, Georgia, serif);
		font-size: 1.5rem;
		font-weight: 600;
		letter-spacing: 0.18em;
		color: var(--color-text, #1a1a1a);
		text-decoration: none;
		line-height: 1;
	}

	.order-badge {
		font-size: var(--text-xs, 0.75rem);
		font-weight: 600;
		color: white;
		background: var(--color-accent, #c45a3b);
		padding: 4px 10px;
		border-radius: 20px;
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.header-actions {
		display: flex;
		align-items: center;
		gap: var(--space-2, 0.5rem);
	}

	.table-badge {
		padding: var(--space-1, 0.25rem) var(--space-3, 0.75rem);
		background: rgba(0, 0, 0, 0.05);
		border: 1px solid var(--color-border, #e5e5e5);
		border-radius: var(--radius-md, 8px);
		font-size: var(--text-sm, 0.875rem);
		font-weight: 600;
		cursor: pointer;
	}

	.set-table-btn {
		padding: var(--space-1, 0.25rem) var(--space-3, 0.75rem);
		background: transparent;
		border: 1px dashed var(--color-border, #ccc);
		border-radius: var(--radius-md, 8px);
		font-size: var(--text-sm, 0.875rem);
		color: var(--color-text-muted, #666);
		cursor: pointer;
	}

	.set-table-btn:hover {
		border-color: var(--color-accent, #c45a3b);
		color: var(--color-accent, #c45a3b);
	}

	.cart-btn {
		position: relative;
		width: 44px;
		height: 44px;
		border: none;
		background: rgba(0, 0, 0, 0.05);
		border-radius: 50%;
		cursor: pointer;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.cart-badge {
		position: absolute;
		top: -4px;
		right: -4px;
		width: 20px;
		height: 20px;
		background: var(--color-accent, #c45a3b);
		color: white;
		border-radius: 50%;
		font-size: 12px;
		font-weight: bold;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.order-content {
		flex: 1;
		padding: var(--space-4, 1rem);
		padding-bottom: 100px;
		max-width: 1200px;
		margin: 0 auto;
		width: 100%;
	}

	/* Table number modal */
	.table-modal-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(0, 0, 0, 0.5);
		display: flex;
		align-items: center;
		justify-content: center;
		z-index: 100;
		padding: var(--space-4, 1rem);
	}

	.table-modal {
		background: var(--color-surface, white);
		border-radius: var(--radius-lg, 12px);
		padding: var(--space-5, 1.5rem);
		width: 100%;
		max-width: 300px;
		text-align: center;
	}

	.table-modal h3 {
		margin: 0 0 var(--space-4, 1rem);
		font-size: var(--text-lg, 1.125rem);
	}

	.table-input {
		width: 100%;
		padding: var(--space-3, 0.75rem);
		border: 2px solid var(--color-border, #e5e5e5);
		border-radius: var(--radius-md, 8px);
		font-size: var(--text-xl, 1.25rem);
		text-align: center;
		font-weight: 600;
	}

	.table-input:focus {
		outline: none;
		border-color: var(--color-accent, #c45a3b);
	}

	.table-actions {
		display: flex;
		gap: var(--space-2, 0.5rem);
		margin-top: var(--space-4, 1rem);
	}

	.btn {
		flex: 1;
		padding: var(--space-3, 0.75rem);
		border: none;
		border-radius: var(--radius-md, 8px);
		font-size: var(--text-body, 1rem);
		font-weight: 600;
		cursor: pointer;
	}

	.btn.cancel {
		background: rgba(0, 0, 0, 0.1);
	}

	.btn.confirm {
		background: var(--color-accent, #c45a3b);
		color: white;
	}

	/* Floating cart button */
	.cart-fab {
		position: fixed;
		bottom: var(--space-5, 1.5rem);
		left: 50%;
		transform: translateX(-50%);
		display: flex;
		align-items: center;
		gap: var(--space-2, 0.5rem);
		padding: var(--space-3, 0.75rem) var(--space-5, 1.5rem);
		background: var(--color-accent, #c45a3b);
		color: white;
		border: none;
		border-radius: 30px;
		font-size: var(--text-lg, 1.125rem);
		font-weight: 600;
		cursor: pointer;
		box-shadow: 0 4px 20px rgba(196, 90, 59, 0.4);
		z-index: 90;
		animation: slideUp 0.3s ease;
	}

	@keyframes slideUp {
		from {
			transform: translateX(-50%) translateY(100px);
			opacity: 0;
		}
		to {
			transform: translateX(-50%) translateY(0);
			opacity: 1;
		}
	}

	.fab-icon {
		flex-shrink: 0;
	}

	.fab-count {
		background: white;
		color: var(--color-accent, #c45a3b);
		width: 28px;
		height: 28px;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: var(--text-sm, 0.875rem);
		font-weight: 700;
	}

	.fab-divider {
		width: 1px;
		height: 24px;
		background: rgba(255, 255, 255, 0.3);
	}

	.fab-total {
		font-family: var(--font-price, system-ui);
	}

	@media (max-width: 480px) {
		.order-content {
			padding: var(--space-3, 0.75rem);
		}
	}
</style>
