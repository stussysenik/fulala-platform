<script lang="ts">
	/**
	 * Orders / Kitchen. The kitchen acts only on PAID orders (money first), so
	 * the live queue shows paid + in-progress tickets keyed to their table.
	 * Below it, a recent-orders list gives table-level tracking and history.
	 */
	import { browser } from '$app/environment';
	import { useQuery, useMutation } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';

	const queueQuery = browser ? useQuery(api.orders.kitchenQueue, {}) : null;
	$: queue = queueQuery ? ($queueQuery ?? []) : [];

	const recentQuery = browser ? useQuery(api.orders.getAllOrders, { limit: 50 }) : null;
	$: recent = recentQuery ? ($recentQuery ?? []) : [];

	const startPreparing = browser ? useMutation(api.orders.startPreparing) : null;
	const completeOrder = browser ? useMutation(api.orders.completeOrder) : null;

	function fmtTime(ms: number | undefined): string {
		if (!ms) return '';
		const d = new Date(ms);
		return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
	}

	function itemCount(o: { items: { quantity: number }[] }): number {
		return o.items.reduce((n, i) => n + i.quantity, 0);
	}

	const STATUS_LABEL: Record<string, string> = {
		active: 'Cart',
		awaiting_payment: 'Awaiting payment',
		paid: 'Paid',
		in_progress: 'Preparing',
		submitted: 'Submitted',
		completed: 'Completed',
		payment_failed: 'Payment failed',
		cancelled: 'Cancelled'
	};
</script>

<svelte:head>
	<title>Orders & Kitchen | Fulala Admin</title>
</svelte:head>

<div class="page">
	<header class="page-head">
		<h1>Orders &amp; Kitchen</h1>
		<p class="sub">Paid tickets to prepare, and recent orders by table.</p>
	</header>

	<section>
		<h2 class="section-title">Kitchen queue <span class="pill">{queue.length}</span></h2>
		{#if queue.length === 0}
			<div class="empty">No paid orders waiting. Tickets appear here the moment payment clears.</div>
		{:else}
			<div class="tickets">
				{#each queue as o (o._id)}
					<div class="ticket" class:prep={o.status === 'in_progress'}>
						<div class="ticket-head">
							<span class="table">Table {o.tableLabel ?? o.tableNumber ?? '—'}</span>
							<span class="time">{fmtTime(o.paidAt ?? o.createdAt)}</span>
						</div>
						<ul class="lines">
							{#each o.items as line}
								<li><span class="qty">{line.quantity}×</span> {line.name}</li>
							{/each}
						</ul>
						{#if o.notes}<p class="notes">“{o.notes}”</p>{/if}
						<div class="ticket-foot">
							<span class="paid">{o.total} Kč paid</span>
							{#if o.status === 'paid'}
								<button class="act" on:click={() => startPreparing && startPreparing({ orderId: o._id })}>
									Start preparing
								</button>
							{:else}
								<button class="act done" on:click={() => completeOrder && completeOrder({ orderId: o._id })}>
									Mark complete
								</button>
							{/if}
						</div>
					</div>
				{/each}
			</div>
		{/if}
	</section>

	<section>
		<h2 class="section-title">Recent orders</h2>
		{#if recent.length === 0}
			<div class="empty">No orders yet.</div>
		{:else}
			<table class="recent">
				<thead>
					<tr><th>Time</th><th>Table</th><th>Items</th><th>Total</th><th>Status</th></tr>
				</thead>
				<tbody>
					{#each recent as o (o._id)}
						<tr>
							<td>{fmtTime(o.createdAt)}</td>
							<td>{o.tableLabel ?? o.tableNumber ?? '—'}</td>
							<td>{itemCount(o)}</td>
							<td>{o.total} Kč</td>
							<td><span class="status s-{o.status}">{STATUS_LABEL[o.status] ?? o.status}</span></td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</section>
</div>

<style>
	.page {
		max-width: 1100px;
		margin: 0 auto;
	}
	.page-head {
		margin-bottom: var(--space-5);
	}
	h1 {
		font-family: 'Cormorant Garamond', Georgia, serif;
		font-size: 2rem;
		margin: 0;
		color: var(--color-text, #2c2c2c);
	}
	.sub {
		margin: 4px 0 0;
		color: var(--color-text-muted, #6b6b6b);
		font-size: 0.9rem;
	}
	section {
		margin-bottom: var(--space-6);
	}
	.section-title {
		font-size: 1rem;
		font-family: 'DM Mono', monospace;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--color-text-muted, #6b6b6b);
		display: flex;
		align-items: center;
		gap: 8px;
		margin-bottom: var(--space-3);
	}
	.pill {
		background: var(--color-accent, #e83636);
		color: #fff;
		font-size: 0.75rem;
		padding: 1px 9px;
		border-radius: 10px;
	}
	.empty {
		padding: var(--space-5);
		text-align: center;
		color: var(--color-text-muted, #6b6b6b);
		background: var(--color-surface, #fff);
		border: 1px dashed var(--color-border, #e8e8e4);
		border-radius: 12px;
	}
	.tickets {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: var(--space-4);
	}
	.ticket {
		background: var(--color-surface, #fff);
		border: 1px solid var(--color-border, #e8e8e4);
		border-left: 4px solid var(--color-available, #16a34a);
		border-radius: 10px;
		padding: var(--space-4);
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	.ticket.prep {
		border-left-color: #f59e0b;
	}
	.ticket-head {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
	}
	.table {
		font-family: 'Cormorant Garamond', Georgia, serif;
		font-size: 1.3rem;
		font-weight: 600;
		color: var(--color-text, #2c2c2c);
	}
	.time {
		font-family: 'DM Mono', monospace;
		font-size: 0.75rem;
		color: var(--color-text-muted, #6b6b6b);
	}
	.lines {
		list-style: none;
		padding: 0;
		margin: 0;
		display: flex;
		flex-direction: column;
		gap: 3px;
	}
	.lines li {
		font-size: 0.9rem;
		color: var(--color-text, #2c2c2c);
	}
	.qty {
		font-family: 'DM Mono', monospace;
		color: var(--color-accent, #e83636);
		font-weight: 600;
	}
	.notes {
		font-size: 0.8rem;
		font-style: italic;
		color: var(--color-text-muted, #6b6b6b);
		margin: 0;
	}
	.ticket-foot {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-top: auto;
		padding-top: 8px;
		border-top: 1px solid var(--color-border, #e8e8e4);
	}
	.paid {
		font-size: 0.8rem;
		color: var(--color-available, #16a34a);
		font-weight: 600;
	}
	.act {
		padding: 6px 12px;
		border: none;
		border-radius: 8px;
		background: #f59e0b;
		color: #fff;
		font-weight: 600;
		font-size: 0.8rem;
		cursor: pointer;
	}
	.act.done {
		background: var(--color-available, #16a34a);
	}
	.recent {
		width: 100%;
		border-collapse: collapse;
		background: var(--color-surface, #fff);
		border: 1px solid var(--color-border, #e8e8e4);
		border-radius: 12px;
		overflow: hidden;
	}
	.recent th,
	.recent td {
		text-align: left;
		padding: 10px 14px;
		font-size: 0.85rem;
		border-bottom: 1px solid var(--color-border, #f0f0ee);
	}
	.recent th {
		font-family: 'DM Mono', monospace;
		font-size: 0.7rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--color-text-muted, #6b6b6b);
	}
	.status {
		font-size: 0.72rem;
		padding: 2px 8px;
		border-radius: 10px;
		font-weight: 600;
		background: #f0f0ee;
		color: #6b6b6b;
	}
	.status.s-paid {
		background: rgba(22, 163, 74, 0.12);
		color: #15803d;
	}
	.status.s-in_progress {
		background: rgba(245, 158, 11, 0.15);
		color: #b45309;
	}
	.status.s-completed {
		background: rgba(37, 99, 235, 0.1);
		color: #1d4ed8;
	}
	.status.s-payment_failed,
	.status.s-cancelled {
		background: rgba(220, 38, 38, 0.1);
		color: #b91c1c;
	}
</style>
