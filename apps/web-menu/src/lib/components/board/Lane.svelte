<script lang="ts">
	/**
	 * One lifecycle column. It states its own count, and when it is empty it says
	 * so in words rather than leaving a hole in the grid.
	 *
	 * Motion is written where the element is: `animate:flip` moves a row when it
	 * changes lane or rises past another, using Svelte's own animation — no
	 * motion library (CANON D16).
	 */
	import { flip } from 'svelte/animate';
	import type { BoardRow } from '$lib/domain/board';
	import type { Role, StaffAction } from '$lib/domain/staffActions';
	import OrderRow from './OrderRow.svelte';

	const {
		title,
		rows,
		now,
		emptyLabel,
		role,
		busyId,
		onact,
	}: {
		title: string;
		rows: readonly BoardRow[];
		now: number;
		emptyLabel: string;
		role: Role;
		busyId: string | null;
		onact: (row: BoardRow, action: StaffAction) => void;
	} = $props();
</script>

<section class="lane" aria-label="{title} ({rows.length})">
	<h3>
		{title}
		<span class="count">{rows.length}</span>
	</h3>

	{#if rows.length === 0}
		<p class="empty">{emptyLabel}</p>
	{:else}
		<ul>
			{#each rows as row (row._id)}
				<li animate:flip={{ duration: 220 }}>
					<OrderRow {row} {now} {role} {onact} busy={busyId === row._id} />
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.lane {
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
		min-width: 0;
	}

	h3 {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		margin: 0;
		font-size: 0.8rem;
		text-transform: uppercase;
		letter-spacing: 0.08em;
		color: var(--muted, #666);
	}

	.count {
		font-variant-numeric: tabular-nums;
		font-weight: 700;
		color: var(--text, #111);
	}

	ul {
		list-style: none;
		margin: 0;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.empty {
		margin: 0;
		padding: 0.75rem 0.85rem;
		border: 1px dashed var(--border, #e5e5e5);
		border-radius: 0.5rem;
		color: var(--muted, #666);
		font-size: 0.85rem;
	}

	@media (prefers-reduced-motion: reduce) {
		li {
			animation: none !important;
		}
	}
</style>
