<script lang="ts">
	import { browser } from '$app/environment';
	import { useQuery, useMutation } from '$lib/convex';
	import { api } from '../../../convex/_generated/api';
	import type { Doc } from '../../../convex/_generated/dataModel';

	import LayoutRenderer from '$lib/components/layouts/LayoutRenderer.svelte';
	import ModifierSelector from '$lib/components/modifiers/ModifierSelector.svelte';
	import { legacyToOptionGroups } from '$lib/domain/optionValidation';
	import OrderCart from '$lib/components/order/OrderCart.svelte';

	import {
		orderSessionId,
		tableNumber,
		tableToken,
		addToCart,
		orderNotes,
		isSubmitting,
		cartItemCount,
		cartTotal,
	} from '$lib/stores/order';

	// Ordering kill switch: the page ships dark. `undefined` (still loading,
	// or the query failing) must read as OFF — orders may only flow once the
	// flag has affirmatively arrived as `true` from the server.
	const orderingEnabledQuery = browser ? useQuery(api.settings.getOrderingEnabled) : null;
	$: orderingEnabled = $orderingEnabledQuery === true;

	// Table identity comes from the scanned QR token (`/order?t=<token>`), never
	// from free text. Capture it from the URL, persist it (so it survives the
	// payment redirect), then resolve it to a real table on the server.
	const urlToken = browser ? new URLSearchParams(window.location.search).get('t') : null;
	if (browser && urlToken) tableToken.set(urlToken);
	const activeToken = browser ? urlToken ?? $tableToken : '';

	const tableQuery =
		browser && activeToken ? useQuery(api.tables.getByToken, { token: activeToken }) : null;
	// undefined = still resolving, null = unknown/disabled token, object = locked table
	$: resolvedTable = tableQuery ? $tableQuery : undefined;

	// Convex mutations
	const addItemMutation = browser ? useMutation(api.orders.addItemToOrder) : null;
	const setTableMutation = browser ? useMutation(api.orders.setTable) : null;
	const updateNotesMutation = browser ? useMutation(api.orders.updateOrderNotes) : null;

	// Lock the order to the resolved table exactly once, and mirror the label
	// into the (now read-only) display store.
	let tableBound = false;
	$: if (resolvedTable && setTableMutation && $orderSessionId && !tableBound) {
		tableBound = true;
		tableNumber.set(resolvedTable.label);
		setTableMutation({ sessionId: $orderSessionId, tableId: resolvedTable._id });
	}

	// UI state
	let selectedItem: Doc<'menuItems'> | null = null;
	let showModifierSelector = false;
	let showCart = false;
	let checkoutError = '';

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

			// Sync with server
			if (addItemMutation) {
				addItemMutation({
					sessionId: $orderSessionId,
					item: {
						menuItemId: item._id,
						name: item.name,
						quantity: 1,
						unitPrice: item.price,
					},
				});
			}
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

		// Sync with server
		if (addItemMutation) {
			addItemMutation({
				sessionId: $orderSessionId,
				item: {
					menuItemId: item._id,
					name: item.name,
					quantity,
					unitPrice: item.price,
					selectedModifiers,
				},
			});
		}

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

	// Prepayment: hand off to the server, which recomputes the authoritative
	// total, opens a Stripe Checkout session, and returns its hosted URL. We
	// never submit the order to the kitchen here — the webhook does that once
	// payment is confirmed.
	async function handleCheckout() {
		if ($cartItemCount === 0) return;
		checkoutError = '';
		$isSubmitting = true;

		try {
			if ($orderNotes && updateNotesMutation) {
				await updateNotesMutation({ sessionId: $orderSessionId, notes: $orderNotes });
			}

			const res = await fetch('/order/checkout', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ sessionId: $orderSessionId }),
			});
			const data = await res.json();
			if (!res.ok || !data.url) {
				throw new Error(data?.error ?? 'Could not start payment');
			}
			window.location.href = data.url; // redirect to Stripe hosted Checkout
		} catch (error) {
			console.error('Checkout failed:', error);
			checkoutError =
				error instanceof Error ? error.message : 'Could not start payment. Please try again.';
		} finally {
			$isSubmitting = false;
		}
	}
</script>

<svelte:head>
	<title>Order | Fulala</title>
	<meta name="description" content="Order your favorite dishes from Fulala" />
</svelte:head>

{#if !orderingEnabled}
	<div class="order-page coming-soon">
		<header class="order-header">
			<div class="header-content">
				<a href="/" class="logo">FULALA</a>
				<span class="order-badge">Self Order</span>
			</div>
		</header>
		<main class="coming-soon-content">
			<p class="coming-soon-title">Objednávky brzy</p>
			<p class="coming-soon-subtitle">Ordering coming soon</p>
			<a href="/" class="coming-soon-link">Prohlédnout menu / View the menu</a>
		</main>
	</div>
{:else if resolvedTable}
<div class="order-page">
	<header class="order-header">
		<div class="header-content">
			<a href="/" class="logo">FULALA</a>
			<span class="order-badge">Self Order</span>
		</div>

		<div class="header-actions">
			<!-- Read-only: the table is fixed by the scanned QR, not editable. -->
			<span class="table-badge" aria-label="Your table">Table {$tableNumber}</span>

			<button class="cart-btn" on:click={toggleCart} aria-label="Open cart">
				<span class="cart-icon">🛒</span>
				{#if $cartItemCount > 0}
					<span class="cart-badge">{$cartItemCount}</span>
				{/if}
			</button>
		</div>
	</header>

	<main class="order-content">
		<LayoutRenderer pageType="order" on:select={handleItemSelect} />
	</main>

	<!-- Floating cart summary -->
	{#if $cartItemCount > 0 && !showCart}
		<button class="cart-fab" on:click={toggleCart}>
			<span class="fab-icon">🛒</span>
			<span class="fab-count">{$cartItemCount}</span>
			<span class="fab-divider"></span>
			<span class="fab-total">
				{($cartTotal / 100).toFixed(2)}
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
	<OrderCart isOpen={showCart} on:close={toggleCart} on:checkout={handleCheckout} />

	{#if checkoutError}
		<div class="checkout-error" role="alert">{checkoutError}</div>
	{/if}
</div>
{:else}
	<!-- No / invalid table token, or still resolving one. The customer never
	     types a table; they scan the QR at their seat. -->
	<div class="order-page gate">
		<header class="order-header">
			<div class="header-content">
				<a href="/" class="logo">FULALA</a>
				<span class="order-badge">Self Order</span>
			</div>
		</header>
		<main class="gate-content">
			{#if resolvedTable === null || !activeToken}
				<p class="gate-title">Scan your table's QR code</p>
				<p class="gate-subtitle">
					To order, scan the QR code on your table. If the code isn't working, please ask a
					staff member.
				</p>
				<a href="/" class="gate-link">View the menu</a>
			{:else}
				<p class="gate-title">Loading your table…</p>
			{/if}
		</main>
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
		font-size: var(--text-xl, 1.25rem);
		font-weight: 900;
		letter-spacing: 2px;
		color: var(--color-text, #1a1a1a);
		text-decoration: none;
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

	.cart-btn {
		position: relative;
		width: 44px;
		height: 44px;
		border: none;
		background: rgba(0, 0, 0, 0.05);
		border-radius: 50%;
		font-size: 20px;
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

	/* Table gate (no/invalid token, or resolving) */
	.gate-content {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--space-2, 0.5rem);
		padding: var(--space-5, 1.5rem);
		text-align: center;
		max-width: 420px;
		margin: 0 auto;
	}

	.gate-title {
		font-size: 1.35rem;
		font-weight: 700;
		color: var(--color-text, #1a1a1a);
		margin: 0;
	}

	.gate-subtitle {
		font-size: 1rem;
		color: var(--color-text-muted, #6b6b6b);
		margin: 0;
		line-height: 1.5;
	}

	.gate-link {
		margin-top: var(--space-4, 1rem);
		color: var(--color-accent, #e83636);
		text-decoration: underline;
		font-size: 0.95rem;
	}

	.checkout-error {
		position: fixed;
		bottom: var(--space-4, 1rem);
		left: 50%;
		transform: translateX(-50%);
		background: var(--color-unavailable, #dc2626);
		color: white;
		padding: var(--space-2, 0.5rem) var(--space-4, 1rem);
		border-radius: var(--radius-md, 8px);
		font-size: var(--text-sm, 0.875rem);
		font-weight: 600;
		z-index: 95;
		box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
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
		font-size: 24px;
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
