<script lang="ts">
	import { browser } from '$app/environment';
	import { onMount } from 'svelte';
	import { useQuery, useMutation } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import type { Doc, Id } from '../../../../convex/_generated/dataModel';

	import LayoutRenderer from '$lib/components/layouts/LayoutRenderer.svelte';
	import ModifierSelector from '$lib/components/modifiers/ModifierSelector.svelte';
	import { legacyToOptionGroups } from '$lib/domain/optionValidation';
	import OrderCart from '$lib/components/order/OrderCart.svelte';
	import PriceDisplay from '$lib/components/PriceDisplay.svelte';

	import {
		orderSessionId,
		tableNumber,
		tableId,
		addToCart,
		clearCart,
		resetOrderSession,
		isSubmitting,
		cartItemCount,
		cartTotal,
	} from '$lib/stores/order';

	// Staff order entry: same ordering machinery guests use, but initiated at the
	// counter/phone with a table chosen up front. Orders are tagged source:"staff".
	const tablesQ = browser ? useQuery(api.tables.listTables) : null;
	const addItemMutation = browser ? useMutation(api.orders.addItemToOrder) : null;
	const submitOrderMutation = browser ? useMutation(api.orders.submitOrder) : null;

	$: tables = ($tablesQ ?? []) as Doc<'tables'>[];

	let selectedItem: Doc<'menuItems'> | null = null;
	let showModifierSelector = false;
	let showCart = false;
	let justPlaced: string | null = null;

	// Each counter order is a clean slate — start fresh on load and after every send.
	onMount(() => startFresh());
	function startFresh() {
		resetOrderSession();
		clearCart();
		tableId.set('');
		tableNumber.set('');
		justPlaced = null;
	}

	function onTablePick(e: Event) {
		const id = (e.currentTarget as HTMLSelectElement).value;
		const t = tables.find((x) => x._id === id);
		tableId.set(id);
		tableNumber.set(t?.label ?? '');
	}

	// Server sync carries the staff binding so the kitchen board shows the table.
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
			source: 'staff',
		});
	}

	function handleItemSelect(event: CustomEvent<{ item: Doc<'menuItems'> }>) {
		const { item } = event.detail;
		if (legacyToOptionGroups(item).length > 0) {
			selectedItem = item;
			showModifierSelector = true;
		} else {
			addToCart({ menuItemId: item._id, name: item.name, quantity: 1, unitPrice: item.price });
			syncAddItem({ menuItemId: item._id, name: item.name, quantity: 1, unitPrice: item.price });
		}
	}

	function handleAddToOrder(
		event: CustomEvent<{ item: Doc<'menuItems'>; quantity: number; selectedModifiers: unknown }>
	) {
		const { item, quantity, selectedModifiers } = event.detail;
		addToCart({ menuItemId: item._id, name: item.name, quantity, unitPrice: item.price, selectedModifiers: selectedModifiers as never });
		syncAddItem({ menuItemId: item._id, name: item.name, quantity, unitPrice: item.price, selectedModifiers });
		showModifierSelector = false;
		selectedItem = null;
	}

	async function handleCheckout() {
		if ($cartItemCount === 0 || !submitOrderMutation) return;
		$isSubmitting = true;
		try {
			await submitOrderMutation({ sessionId: $orderSessionId });
			const placedFor = $tableNumber ? `Stůl ${$tableNumber}` : 'order';
			showCart = false;
			startFresh();
			justPlaced = `Sent to kitchen — ${placedFor}`;
		} catch (err) {
			console.error('Staff order submit failed:', err);
			alert('Could not send the order. Please try again.');
		} finally {
			$isSubmitting = false;
		}
	}

	$: canOrder = Boolean($tableId);
</script>

<svelte:head><title>New Order · Fulala</title></svelte:head>

<div class="entry">
	<header class="entry-head">
		<div>
			<h1>New Order</h1>
			<p class="muted">Take an order at the counter or by phone — it lands on the kitchen board tagged <strong>staff</strong>.</p>
		</div>
		<div class="head-right">
			<label class="table-pick">
				<span>Table</span>
				<select on:change={onTablePick} value={$tableId}>
					<option value="" disabled>Choose…</option>
					{#each tables as t (t._id)}
						<option value={t._id}>{t.label} · {t.capacity}p</option>
					{/each}
				</select>
			</label>
			<button class="cart-btn" disabled={$cartItemCount === 0} on:click={() => (showCart = true)}>
				🛒 {$cartItemCount}
				{#if $cartItemCount > 0}· <PriceDisplay price={$cartTotal} />{/if}
			</button>
		</div>
	</header>

	{#if justPlaced}
		<p class="placed" role="status">{justPlaced}</p>
	{/if}

	{#if !canOrder}
		<p class="hint">Pick a table to start the order.</p>
	{/if}

	<main class="entry-menu" class:locked={!canOrder}>
		<LayoutRenderer pageType="order" on:select={handleItemSelect} />
	</main>

	{#if selectedItem}
		<ModifierSelector
			item={selectedItem}
			isOpen={showModifierSelector}
			on:close={() => { showModifierSelector = false; selectedItem = null; }}
			on:addToOrder={handleAddToOrder}
		/>
	{/if}

	<OrderCart isOpen={showCart} on:close={() => (showCart = false)} on:checkout={handleCheckout} />
</div>

<style>
	/* One spacing scale (--space-*), one type scale (--text-*), 44px touch targets,
	   and a single shared left/right edge for every row — order-entry discipline. */
	.entry {
		display: flex;
		flex-direction: column;
		gap: var(--space-4, 1.5rem);
		max-width: 1100px;
	}

	.entry-head {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: var(--space-3, 1rem);
		flex-wrap: wrap;
	}

	.entry-head h1 {
		font-size: var(--text-2xl, 1.5rem);
		font-weight: 700;
		line-height: 1.15;
		margin: 0;
		color: #2c2c2c;
	}

	.muted {
		color: #6b6b6b;
		font-size: var(--text-sm, 0.875rem);
		line-height: 1.5;
		margin: var(--space-1, 0.25rem) 0 0;
		max-width: 44ch;
	}

	.head-right {
		display: flex;
		align-items: flex-end;
		gap: var(--space-2, 0.5rem);
	}

	.table-pick {
		display: flex;
		flex-direction: column;
		gap: var(--space-1, 0.25rem);
		font-size: var(--text-xs, 0.75rem);
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: #6b6b6b;
	}

	.table-pick select {
		min-height: 44px;
		padding: 0 var(--space-3, 0.75rem);
		border: 1px solid #e0e0e0;
		border-radius: var(--radius-md, 0.5rem);
		font-size: var(--text-base, 1rem);
		background: #fff;
		min-width: 10rem;
		color: #2c2c2c;
	}

	.table-pick select:focus-visible {
		outline: 2px solid #2c2c2c;
		outline-offset: 1px;
	}

	.cart-btn {
		min-height: 44px;
		padding: 0 var(--space-4, 1rem);
		border: none;
		border-radius: var(--radius-md, 0.5rem);
		background: #2c2c2c;
		color: #fff;
		font-weight: 600;
		font-size: var(--text-base, 1rem);
		cursor: pointer;
		display: inline-flex;
		gap: var(--space-2, 0.5rem);
		align-items: center;
		transition: background var(--transition-fast, 0.15s ease);
	}

	.cart-btn:hover:not(:disabled) {
		background: #1a1a1a;
	}

	.cart-btn:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}

	.placed {
		background: #ecfdf3;
		color: #15803d;
		border: 1px solid #bbf7d0;
		border-radius: var(--radius-md, 0.5rem);
		padding: var(--space-3, 0.75rem) var(--space-4, 1rem);
		font-weight: 600;
		margin: 0;
	}

	.hint {
		color: #6b6b6b;
		font-style: italic;
		margin: 0;
	}

	.entry-menu.locked {
		opacity: 0.45;
		pointer-events: none;
		filter: grayscale(0.3);
	}

	/* Phone: controls go full-width under the title instead of cramping the row. */
	@media (max-width: 640px) {
		.head-right {
			width: 100%;
		}
		.table-pick {
			flex: 1;
		}
		.table-pick select {
			width: 100%;
		}
	}
</style>
