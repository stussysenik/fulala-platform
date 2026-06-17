<!--
  /service/[slug] — The Pass.

  ONE live board, projected through the station registry. The slug picks the
  station "flavor": which tickets show and the single forward action per ticket.
  serviceBoard is a reactive Convex query, so when the kitchen taps "ready" the
  expo board updates the same instant — feedback at every step, no refresh.

  Switch slugs in the header to change role (kitchen → expo → floor → pass).
-->
<script lang="ts">
	import { page } from '$app/stores';
	import { useQuery, useConvexClient } from 'convex-svelte';
	import { api } from '$canonical/_generated/api';
	import { STATIONS, getStation, STATUS_META, type OrderStatus } from '$lib/service/stations';

	const client = useConvexClient();

	const slug = $derived($page.params.slug);
	const station = $derived(getStation(slug));

	// Single reactive subscription feeding the whole brigade.
	const boardQuery = useQuery(api.orders.serviceBoard, () => ({}));

	// Tickets this station is responsible for, oldest first (already sorted server-side).
	const tickets = $derived.by(() => {
		const all = (boardQuery.data ?? []) as any[];
		if (!station) return [];
		const watch = new Set(station.watch);
		return all.filter((t) => watch.has(t.status as OrderStatus));
	});

	let error = $state('');
	let busyId = $state<string | null>(null);

	async function advance(ticket: any) {
		if (!station) return;
		const action = station.actions[ticket.status as OrderStatus];
		if (!action) return;
		busyId = ticket._id;
		error = '';
		try {
			await client.mutation(api.orders.transitionOrder, {
				orderId: ticket._id,
				to: action.to,
				expectedVersion: ticket.stateVersion,
			});
		} catch (e) {
			// The most common legal-but-blocked case: served → completed needs the
			// order settled. Surface it plainly instead of failing silently.
			error =
				e instanceof Error
					? e.message.replace(/^.*Error:\s*/, '')
					: 'Could not advance ticket';
		} finally {
			busyId = null;
		}
	}

	function elapsed(createdAt: number): string {
		const mins = Math.max(0, Math.floor((Date.now() - createdAt) / 60000));
		if (mins < 1) return 'just now';
		if (mins < 60) return `${mins}m`;
		return `${Math.floor(mins / 60)}h ${mins % 60}m`;
	}

	const kc = (haler: number) => `${Math.round((haler ?? 0) / 100)} Kč`;
</script>

<svelte:head><title>{station ? `${station.label} · The Pass` : 'The Pass'}</title></svelte:head>

{#if !station}
	<div class="unknown">
		<h1>Unknown station “{slug}”</h1>
		<p>Pick a station:</p>
		<nav class="switcher">
			{#each STATIONS as s}
				<a href={`/service/${s.slug}`}>{s.emoji} {s.label}</a>
			{/each}
		</nav>
	</div>
{:else}
	<div class="pass" style:--accent={station.accent}>
		<header class="pass-header">
			<div class="station-id">
				<span class="emoji">{station.emoji}</span>
				<div>
					<h1>{station.label}</h1>
					<p class="blurb">{station.blurb}</p>
				</div>
				<span class="ticket-count">{tickets.length}</span>
			</div>
			<nav class="switcher">
				{#each STATIONS as s}
					<a
						href={`/service/${s.slug}`}
						class:active={s.slug === slug}
						style:--chip={s.accent}
					>
						{s.emoji} {s.label}
					</a>
				{/each}
			</nav>
		</header>

		{#if error}
			<div class="error" role="alert">{error}</div>
		{/if}

		{#if boardQuery.isLoading}
			<div class="empty">Loading the board…</div>
		{:else if tickets.length === 0}
			<div class="empty">
				<span class="big">{station.emoji}</span>
				<p>No tickets right now. New orders will appear here live.</p>
			</div>
		{:else}
			<div class="tickets">
				{#each tickets as ticket (ticket._id)}
					{@const meta = STATUS_META[ticket.status as OrderStatus]}
					{@const action = station.actions[ticket.status as OrderStatus]}
					<article class="ticket" style:--status={meta.color}>
						<header class="ticket-head">
							<span class="order-no">{ticket.orderNumber}</span>
							<span class="status-badge" style:background={meta.color}>{meta.label}</span>
						</header>
						<div class="ticket-meta">
							{#if ticket.tableName}<span class="table">🪑 {ticket.tableName}</span>{/if}
							<span class="time">⏱ {elapsed(ticket.createdAt)}</span>
							<span class="fulfil">{ticket.fulfillment}</span>
						</div>

						<ul class="lines">
							{#each ticket.items as line}
								<li>
									<span class="qty">{line.quantity}×</span>
									<span class="name">{line.nameSnapshot}</span>
								</li>
							{/each}
						</ul>

						{#if ticket.notes}<p class="notes">“{ticket.notes}”</p>{/if}

						<footer class="ticket-foot">
							<span class="total">{kc(ticket.total)}</span>
							{#if action}
								<button
									class="advance"
									disabled={busyId === ticket._id}
									onclick={() => advance(ticket)}
								>
									{busyId === ticket._id ? '…' : action.label} →
								</button>
							{/if}
						</footer>
					</article>
				{/each}
			</div>
		{/if}
	</div>
{/if}

<style>
	.pass {
		min-height: 100vh;
		background: #0f1115;
		color: #f3f4f6;
		padding: 1rem 1.25rem 3rem;
	}
	.pass-header {
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
		margin-bottom: 1.25rem;
	}
	.station-id {
		display: flex;
		align-items: center;
		gap: 0.9rem;
	}
	.station-id .emoji {
		font-size: 2.4rem;
	}
	.station-id h1 {
		margin: 0;
		font-size: 1.5rem;
		color: var(--accent);
	}
	.blurb {
		margin: 0.15rem 0 0;
		color: #9ca3af;
		font-size: 0.85rem;
	}
	.ticket-count {
		margin-left: auto;
		font-size: 1.6rem;
		font-weight: 800;
		background: var(--accent);
		color: #fff;
		min-width: 2.4rem;
		height: 2.4rem;
		border-radius: 12px;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0 0.5rem;
	}
	.switcher {
		display: flex;
		gap: 0.5rem;
		flex-wrap: wrap;
	}
	.switcher a {
		text-decoration: none;
		font-size: 0.85rem;
		font-weight: 600;
		color: #d1d5db;
		background: #1c2128;
		border: 1px solid #2d333b;
		padding: 0.35rem 0.75rem;
		border-radius: 999px;
	}
	.switcher a.active {
		background: var(--chip);
		color: #fff;
		border-color: var(--chip);
	}
	.error {
		background: #7f1d1d;
		color: #fecaca;
		padding: 0.6rem 0.9rem;
		border-radius: 8px;
		margin-bottom: 1rem;
		font-size: 0.85rem;
	}
	.empty {
		text-align: center;
		padding: 4rem 1rem;
		color: #6b7280;
	}
	.empty .big {
		font-size: 3rem;
		display: block;
		margin-bottom: 0.5rem;
		opacity: 0.5;
	}
	.tickets {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
		gap: 0.85rem;
	}
	.ticket {
		background: #1a1e24;
		border: 1px solid #2d333b;
		border-top: 4px solid var(--status);
		border-radius: 12px;
		padding: 0.85rem;
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
	}
	.ticket-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}
	.order-no {
		font-weight: 800;
		font-size: 1.05rem;
		letter-spacing: 0.02em;
	}
	.status-badge {
		font-size: 0.65rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: #fff;
		padding: 2px 8px;
		border-radius: 999px;
	}
	.ticket-meta {
		display: flex;
		gap: 0.6rem;
		flex-wrap: wrap;
		font-size: 0.78rem;
		color: #9ca3af;
	}
	.fulfil {
		text-transform: capitalize;
	}
	.lines {
		list-style: none;
		margin: 0;
		padding: 0.4rem 0;
		border-top: 1px solid #2d333b;
		border-bottom: 1px solid #2d333b;
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}
	.lines li {
		display: flex;
		gap: 0.5rem;
		font-size: 0.95rem;
	}
	.qty {
		font-weight: 800;
		color: var(--accent);
		min-width: 1.8rem;
	}
	.notes {
		margin: 0;
		font-size: 0.8rem;
		color: #fbbf24;
		font-style: italic;
	}
	.ticket-foot {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-top: auto;
	}
	.total {
		font-weight: 700;
		color: #d1d5db;
	}
	.advance {
		border: none;
		background: var(--accent);
		color: #fff;
		font-weight: 700;
		font-size: 0.85rem;
		padding: 0.5rem 0.85rem;
		border-radius: 8px;
		cursor: pointer;
	}
	.advance:disabled {
		opacity: 0.5;
		cursor: wait;
	}
	.unknown {
		padding: 3rem 1.5rem;
		text-align: center;
	}
	.unknown .switcher {
		justify-content: center;
		margin-top: 1rem;
	}
</style>
