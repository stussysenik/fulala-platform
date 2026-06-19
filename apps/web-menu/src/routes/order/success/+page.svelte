<script lang="ts">
	/**
	 * Post-payment landing. Stripe redirects here after Checkout. We don't trust
	 * the redirect for fulfilment — the webhook does that — so this page watches
	 * the order via a live Convex query and reflects its real status: confirming
	 * → paid (kitchen has it) → or a failure/timeout fallback.
	 */
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import { useQuery } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import { orderSessionId, clearCart, resetOrderSession, orderNotes } from '$lib/stores/order';

	const orderQuery = browser ? useQuery(api.orders.getOrderBySession, { sessionId: $orderSessionId }) : null;
	$: order = orderQuery ? $orderQuery : undefined;
	$: status = order?.status;
	$: paid = status === 'paid' || status === 'in_progress' || status === 'completed';
	$: failed = status === 'payment_failed' || status === 'cancelled';

	function startNewOrder() {
		resetOrderSession();
		clearCart();
		orderNotes.set('');
		goto('/');
	}
</script>

<svelte:head>
	<title>Order confirmed | Fulala</title>
</svelte:head>

<div class="success-page">
	<header class="success-header">
		<a href="/" class="logo">FULALA</a>
	</header>

	<main class="success-content">
		{#if paid && order}
			<div class="check" aria-hidden="true">✓</div>
			<h1>Payment received</h1>
			<p class="lead">The kitchen has your order. Thanks!</p>

			<div class="summary">
				<div class="row"><span>Table</span><strong>{order.tableLabel ?? order.tableNumber ?? '—'}</strong></div>
				<div class="row"><span>Items</span><strong>{order.items.reduce((n: number, i: { quantity: number }) => n + i.quantity, 0)}</strong></div>
				<div class="row total"><span>Paid</span><strong>{order.total} Kč</strong></div>
			</div>

			<button class="primary" on:click={startNewOrder}>Start a new order</button>
		{:else if failed}
			<div class="cross" aria-hidden="true">!</div>
			<h1>Payment not completed</h1>
			<p class="lead">Your payment didn't go through, so nothing was charged. Please try again from your table.</p>
			<a class="primary" href="/order">Back to ordering</a>
		{:else}
			<div class="spinner" aria-hidden="true"></div>
			<h1>Confirming your payment…</h1>
			<p class="lead">This usually takes a few seconds. You can keep this page open.</p>
		{/if}
	</main>
</div>

<style>
	.success-page {
		min-height: 100vh;
		background: var(--color-bg, #faf9f7);
		display: flex;
		flex-direction: column;
	}
	.success-header {
		padding: var(--space-3, 0.75rem) var(--space-4, 1rem);
		background: var(--color-surface, white);
		border-bottom: 1px solid var(--color-border, #e5e5e5);
	}
	.logo {
		font-size: var(--text-xl, 1.25rem);
		font-weight: 900;
		letter-spacing: 2px;
		color: var(--color-text, #1a1a1a);
		text-decoration: none;
	}
	.success-content {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--space-3, 0.75rem);
		padding: var(--space-5, 1.5rem);
		text-align: center;
		max-width: 420px;
		margin: 0 auto;
		width: 100%;
	}
	h1 {
		font-size: 1.5rem;
		margin: 0;
		color: var(--color-text, #1a1a1a);
	}
	.lead {
		color: var(--color-text-muted, #6b6b6b);
		margin: 0;
		line-height: 1.5;
	}
	.check,
	.cross {
		width: 64px;
		height: 64px;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 2rem;
		font-weight: 700;
		color: white;
	}
	.check {
		background: var(--color-available, #16a34a);
	}
	.cross {
		background: var(--color-unavailable, #dc2626);
	}
	.summary {
		width: 100%;
		background: var(--color-surface, white);
		border: 1px solid var(--color-border, #e5e5e5);
		border-radius: var(--radius-lg, 12px);
		padding: var(--space-4, 1rem);
		margin: var(--space-2, 0.5rem) 0;
	}
	.row {
		display: flex;
		justify-content: space-between;
		padding: var(--space-2, 0.5rem) 0;
		color: var(--color-text-muted, #6b6b6b);
	}
	.row strong {
		color: var(--color-text, #1a1a1a);
	}
	.row.total {
		border-top: 1px solid var(--color-border, #e5e5e5);
		font-size: 1.1rem;
		margin-top: var(--space-1, 0.25rem);
	}
	.primary {
		margin-top: var(--space-3, 0.75rem);
		padding: var(--space-3, 0.75rem) var(--space-5, 1.5rem);
		background: var(--color-accent, #e83636);
		color: white;
		border: none;
		border-radius: 30px;
		font-size: var(--text-lg, 1.125rem);
		font-weight: 600;
		cursor: pointer;
		text-decoration: none;
	}
	.spinner {
		width: 48px;
		height: 48px;
		border: 4px solid var(--color-border, #e5e5e5);
		border-top-color: var(--color-accent, #e83636);
		border-radius: 50%;
		animation: spin 0.8s linear infinite;
	}
	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
</style>
