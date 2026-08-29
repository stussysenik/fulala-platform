<script lang="ts">
	import { browser } from '$app/environment';
	import { useQuery } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import type { Id } from '../../../../convex/_generated/dataModel';

	// The order whose tamper-evident history to show. Subscribes live, so the
	// timeline grows as the kitchen advances the ticket — like watching a Google
	// Docs revision history fill in.
	export let orderId: Id<'customerOrders'> | string;
	// Start expanded (admin/receipt) or collapsed behind a pill (guest tracker).
	export let open = false;

	const historyQ = browser
		? useQuery(api.orderLedger.historyForOrder, { orderId: orderId as Id<'customerOrders'> })
		: null;
	$: events = (historyQ ? $historyQ : null) ?? [];
	$: count = events.length;
	// The chain head's hash doubles as an integrity fingerprint — the revision id.
	$: fingerprint = count > 0 ? events[count - 1].hash.slice(0, 10) : '';

	// A small visual vocabulary for each lifecycle moment.
	const ICON: Record<string, string> = {
		created: '🧾',
		item_added: '➕',
		submitted: '📨',
		kds_advanced: '🍳',
		completed: '✅',
	};

	function clock(at: number): string {
		return new Date(at).toLocaleTimeString('cs-CZ', { hour: '2-digit', minute: '2-digit' });
	}
</script>

{#if count > 0}
	<div class="provenance" class:open>
		<button
			type="button"
			class="prov-toggle"
			aria-expanded={open}
			on:click={() => (open = !open)}
		>
			<span class="shield" aria-hidden="true">🛡️</span>
			<span class="prov-label">Secured history</span>
			<span class="prov-count">{count} {count === 1 ? 'step' : 'steps'}</span>
			<span class="chevron" class:flipped={open} aria-hidden="true">▾</span>
		</button>

		{#if open}
			<ol class="timeline" aria-label="Order history">
				{#each events as e (e.seq)}
					<li class="event">
						<span class="dot" aria-hidden="true">{ICON[e.action] ?? '•'}</span>
						<span class="event-body">
							<span class="event-summary">{e.summary}</span>
							<time class="event-time" datetime={new Date(e.at).toISOString()}>{clock(e.at)}</time>
						</span>
					</li>
				{/each}
			</ol>
			<p class="fingerprint" title="Cryptographic fingerprint of this order's history">
				<span aria-hidden="true">🔒</span> Tamper-evident · <code>#{fingerprint}</code>
			</p>
		{/if}
	</div>
{/if}

<style>
	.provenance {
		border: 1px solid var(--color-border, #e5e5e5);
		border-radius: var(--radius-md, 8px);
		background: var(--color-surface, #fff);
		overflow: hidden;
	}

	.prov-toggle {
		display: flex;
		align-items: center;
		gap: var(--space-2, 0.5rem);
		width: 100%;
		min-height: 40px;
		padding: var(--space-2, 0.5rem) var(--space-3, 0.75rem);
		border: none;
		background: transparent;
		cursor: pointer;
		font: inherit;
		text-align: left;
		color: var(--color-text, #1a1a1a);
	}

	.shield {
		font-size: 0.95rem;
		line-height: 1;
	}

	.prov-label {
		font-weight: 600;
		font-size: var(--text-sm, 0.875rem);
	}

	.prov-count {
		margin-left: auto;
		font-size: var(--text-xs, 0.75rem);
		color: var(--color-text-muted, #666);
		font-variant-numeric: tabular-nums;
	}

	.chevron {
		font-size: 0.7rem;
		color: var(--color-text-muted, #999);
		transition: transform var(--anim-duration-quick, 200ms) ease;
	}

	.chevron.flipped {
		transform: rotate(180deg);
	}

	.timeline {
		list-style: none;
		margin: 0;
		padding: var(--space-2, 0.5rem) var(--space-3, 0.75rem) var(--space-1, 0.25rem);
		border-top: 1px solid var(--color-border, #eee);
		display: flex;
		flex-direction: column;
	}

	.event {
		display: flex;
		gap: var(--space-2, 0.5rem);
		position: relative;
		padding-bottom: var(--space-3, 0.75rem);
	}

	/* Connector line down the spine of the timeline. */
	.event:not(:last-child)::before {
		content: '';
		position: absolute;
		left: 9px;
		top: 20px;
		bottom: 0;
		width: 2px;
		background: var(--color-border, #e5e5e5);
	}

	.dot {
		flex-shrink: 0;
		width: 20px;
		height: 20px;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 11px;
		background: var(--color-surface, #fff);
		border-radius: 50%;
		z-index: 1;
	}

	.event-body {
		display: flex;
		flex-direction: column;
		gap: 1px;
		min-width: 0;
	}

	.event-summary {
		font-size: var(--text-sm, 0.875rem);
		color: var(--color-text, #1a1a1a);
	}

	.event-time {
		font-size: var(--text-xs, 0.75rem);
		color: var(--color-text-muted, #999);
		font-variant-numeric: tabular-nums;
	}

	.fingerprint {
		margin: 0;
		padding: var(--space-2, 0.5rem) var(--space-3, 0.75rem);
		border-top: 1px solid var(--color-border, #eee);
		font-size: var(--text-xs, 0.75rem);
		color: var(--color-text-muted, #666);
		background: rgba(0, 0, 0, 0.02);
	}

	.fingerprint code {
		font-family: var(--font-price, 'DM Mono', monospace);
		color: var(--color-text, #1a1a1a);
	}

	@media (prefers-reduced-motion: reduce) {
		.chevron {
			transition: none;
		}
	}
</style>
