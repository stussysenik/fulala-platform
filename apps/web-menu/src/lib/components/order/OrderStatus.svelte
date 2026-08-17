<script lang="ts">
	import { createEventDispatcher } from 'svelte';
	import { browser } from '$app/environment';
	import { get } from 'svelte/store';
	import { useQuery } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import { orderSessionId, formatModifiers } from '$lib/stores/order';
	import { formatOrderNumber } from '$lib/domain/orderNumber';
	import { t, lang } from '$lib/i18n/store';
	import PriceDisplay from '../PriceDisplay.svelte';
	import ProvenanceChip from './ProvenanceChip.svelte';
	import PaymentSheet from './PaymentSheet.svelte';

	export let orderNumber: string = '';

	const dispatch = createEventDispatcher<{ receipt: void; newOrder: void }>();

	// Live ticket for the session that just checked out. Subscribes to the SAME
	// record the kitchen board mutates, so the guest watches their order advance
	// in real time — no refresh, no polling. Captured at mount: a "new order"
	// remounts this component under a fresh session (see parent {#key}).
	const sessionId = get(orderSessionId);
	const orderQ = browser ? useQuery(api.orders.getLatestForSession, { sessionId }) : null;
	$: order = orderQ ? $orderQ : null;

	// Lifecycle the board writes: undefined == freshly submitted ("Received"),
	// then preparing → ready → served. The guest sees plain language, not the
	// kdsStatus enum.
	type Stage = 'new' | 'preparing' | 'ready' | 'served';
	let STEPS: { key: Stage; en: string; cs: string; icon: string }[];
	$: STEPS = [
		{ key: 'new', en: $t.orderStatusStepNew, cs: 'Přijato', icon: '📝' },
		{ key: 'preparing', en: $t.orderStatusStepPreparing, cs: 'Vaříme', icon: '🍳' },
		{ key: 'ready', en: $t.orderStatusStepReady, cs: 'Hotovo', icon: '🔔' },
		{ key: 'served', en: $t.orderStatusStepServed, cs: 'Podáno', icon: '✨' },
	];
	$: stage = (order?.kdsStatus as Stage | null | undefined) ?? 'new';
	$: activeIndex = STEPS.findIndex((s) => s.key === stage);

	// One headline that carries the emotional beat of each stage. The "ready"
	// beat is the payoff — it gets the celebratory treatment in the markup.
	const HEADLINES: Record<Stage, { title: () => string; sub: () => string }> = {
		new: { title: () => $t.orderStatusNewTitle, sub: () => $t.orderStatusNewSub },
		preparing: { title: () => $t.orderStatusPreparingTitle, sub: () => $t.orderStatusPreparingSub },
		ready: { title: () => $t.orderStatusReadyTitle, sub: () => $t.orderStatusReadySub },
		served: { title: () => $t.orderStatusServedTitle, sub: () => $t.orderStatusServedSub },
	};
	$: headline = HEADLINES[stage];

	$: items = order?.items ?? [];
	$: tableLabel = order?.tableNumber ?? '';
	// Pay-at-table: the order subscription carries paymentStatus, so this flips
	// to the paid badge the moment the Stripe webhook settles — no client trust.
	$: isPaid = order?.paymentStatus === 'paid';
	// A refunded order must NOT fall through to the pay sheet again — show the
	// refunded notice instead so the guest can't re-pay a reversed order.
	$: isRefunded = order?.paymentStatus === 'refunded';
	$: payMethodEn = order?.paymentMethod === 'cash' ? ' cash' : order?.paymentMethod === 'card' ? ' card' : '';
	$: payMethodCs = order?.paymentMethod === 'cash' ? ' hotově' : order?.paymentMethod === 'card' ? ' kartou' : '';

	// Prefer the server-stamped daily number; fall back to the prop until it lands.
	$: refLabel =
		order?.dailyNumber != null
			? formatOrderNumber(
					{
						dailyNumber: order.dailyNumber,
						dayKey: order.dayKey ?? undefined,
						source: order.source ?? undefined,
						channel: order.channel ?? undefined,
					},
					'sourced',
				)
			: orderNumber;
</script>

<div class="status" class:is-ready={stage === 'ready'}>
	<div class="status-card">
		<header class="status-head">
			<span class="brand">FULALA</span>
			<span class="ref">{refLabel || '···'}</span>
		</header>

		<div class="hero" aria-live="polite">
			<div class="hero-icon" class:pulse={stage === 'ready'}>{STEPS[activeIndex]?.icon ?? '📝'}</div>
			<h1 class="hero-title">{headline.title()}</h1>
			<p class="hero-sub">{headline.sub()}</p>
			{#if tableLabel}
				<span class="table-chip">{$t.orderStatusTable} {tableLabel}</span>
			{/if}
		</div>

		<!-- Progress rail: filled up to and including the active stage. -->
		<ol class="rail" aria-label={$t.orderProgressAria}>
			{#each STEPS as step, i (step.key)}
				<li
					class="step"
					class:done={i < activeIndex}
					class:current={i === activeIndex}
					aria-current={i === activeIndex ? 'step' : undefined}
				>
					<span class="node">
						{#if i < activeIndex}✓{:else}{step.icon}{/if}
					</span>
					<span class="step-label">{step.en}</span>
					<span class="step-cs">{step.cs}</span>
				</li>
			{/each}
		</ol>

		{#if items.length > 0}
			<section class="lines">
				{#each items as item, i (i)}
					<div class="line">
						<span class="line-qty">{item.quantity}×</span>
						<span class="line-body">
							<span class="line-name">{item.name}</span>
							{#if item.selectedModifiers}
								{@const mods = formatModifiers(item.selectedModifiers)}
								{#if mods}<span class="line-mods">{mods}</span>{/if}
							{/if}
							{#if item.note}<span class="line-note">📝 {item.note}</span>{/if}
						</span>
						<span class="line-price">
							<PriceDisplay price={item.unitPrice * item.quantity} />
						</span>
					</div>
				{/each}
				<div class="line total">
					<span class="line-body"><span class="line-name">Celkem · Total</span></span>
					<span class="line-price"><PriceDisplay price={order?.total ?? 0} /></span>
				</div>
			</section>
		{:else}
			<p class="placeholder">{$t.orderLoading}</p>
		{/if}

		{#if order?._id && items.length > 0}
			<div class="pay-slot">
				{#if isRefunded}
					<p class="refunded-badge">↩︎ {$t.orderStatusRefunded} · <span class="badge-cs">{$t.orderStatusRefundedCs}</span></p>
				{:else if isPaid}
					<p class="paid-badge">✅ {$t.orderStatusPaidWith}{payMethodEn} — thank you! · <span class="badge-cs">{$t.orderStatusPayCs}{payMethodCs}</span></p>
				{:else}
					<PaymentSheet orderId={order._id} total={order?.total ?? 0} />
				{/if}
			</div>
		{/if}

		{#if order?._id}
			<div class="provenance-slot">
				<ProvenanceChip orderId={order._id} />
			</div>
		{/if}

		<footer class="actions">
			<button class="btn ghost" on:click={() => dispatch('receipt')}>
				{$t.orderViewReceipt}
			</button>
			<button class="btn primary" on:click={() => dispatch('newOrder')}>
				{$t.orderNewOrder}
			</button>
		</footer>
	</div>
</div>

<style>
	.status {
		position: fixed;
		inset: 0;
		z-index: 1000;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: var(--space-4, 1rem);
		background: var(--color-bg, #faf9f7);
		overflow-y: auto;
	}

	.status-card {
		width: 100%;
		max-width: 440px;
		background: var(--color-surface, #fff);
		border-radius: var(--radius-lg, 12px);
		box-shadow: 0 12px 40px rgba(0, 0, 0, 0.12);
		overflow: hidden;
		animation: cardIn var(--anim-duration-normal, 400ms) var(--anim-ease-enter, cubic-bezier(0.34, 1.56, 0.64, 1)) both;
	}

	@keyframes cardIn {
		from { opacity: 0; transform: translateY(16px) scale(0.98); }
		to { opacity: 1; transform: translateY(0) scale(1); }
	}

	.status-head {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: var(--space-3, 0.75rem) var(--space-4, 1rem);
		border-bottom: 1px solid var(--color-border, #e5e5e5);
	}

	.brand {
		font-weight: 900;
		letter-spacing: 2px;
		font-size: var(--text-sm, 0.875rem);
	}

	.ref {
		font-family: var(--font-price, 'DM Mono', monospace);
		font-size: var(--text-sm, 0.875rem);
		color: var(--color-text-muted, #666);
	}

	/* Hero — the emotional beat */
	.hero {
		text-align: center;
		padding: var(--space-6, 2rem) var(--space-4, 1rem) var(--space-5, 1.5rem);
	}

	.hero-icon {
		font-size: 56px;
		line-height: 1;
		margin-bottom: var(--space-3, 0.75rem);
	}

	.hero-icon.pulse {
		animation: pulse 1.4s ease-in-out infinite;
	}

	@keyframes pulse {
		0%, 100% { transform: scale(1); }
		50% { transform: scale(1.12); }
	}

	.hero-title {
		font-size: var(--text-2xl, 1.5rem);
		font-weight: 700;
		margin: 0 0 var(--space-1, 0.25rem);
		color: var(--color-text, #1a1a1a);
	}

	.is-ready .hero-title {
		color: var(--color-success, #16a34a);
	}

	.hero-sub {
		margin: 0 0 var(--space-3, 0.75rem);
		color: var(--color-text-muted, #666);
		font-size: var(--text-body, 1rem);
	}

	.table-chip {
		display: inline-block;
		padding: 4px 12px;
		background: rgba(0, 0, 0, 0.05);
		border-radius: 20px;
		font-size: var(--text-sm, 0.875rem);
		font-weight: 600;
	}

	/* Progress rail */
	.rail {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		list-style: none;
		margin: 0;
		padding: 0 var(--space-4, 1rem) var(--space-5, 1.5rem);
		position: relative;
	}

	.step {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		position: relative;
		text-align: center;
	}

	/* Connector line between nodes, behind them. */
	.step:not(:first-child)::before {
		content: '';
		position: absolute;
		top: 18px;
		right: 50%;
		width: 100%;
		height: 2px;
		background: var(--color-border, #e5e5e5);
		z-index: 0;
	}

	.step.done::before,
	.step.current::before {
		background: var(--color-accent, #c45a3b);
	}

	.node {
		position: relative;
		z-index: 1;
		width: 36px;
		height: 36px;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 16px;
		background: var(--color-surface, #fff);
		border: 2px solid var(--color-border, #e5e5e5);
		color: var(--color-text-muted, #666);
		transition:
			background-color var(--anim-duration-normal, 400ms) ease,
			border-color var(--anim-duration-normal, 400ms) ease,
			transform var(--anim-duration-normal, 400ms) var(--anim-ease-spring, ease);
	}

	.step.done .node {
		background: var(--color-accent, #c45a3b);
		border-color: var(--color-accent, #c45a3b);
		color: #fff;
	}

	.step.current .node {
		border-color: var(--color-accent, #c45a3b);
		color: var(--color-accent, #c45a3b);
		transform: scale(1.12);
		box-shadow: 0 0 0 4px color-mix(in srgb, var(--color-accent, #c45a3b) 18%, transparent);
	}

	.is-ready .step.current .node {
		border-color: var(--color-success, #16a34a);
		color: var(--color-success, #16a34a);
		box-shadow: 0 0 0 4px color-mix(in srgb, var(--color-success, #16a34a) 22%, transparent);
	}

	.step-label {
		font-size: var(--text-xs, 0.75rem);
		font-weight: 600;
		color: var(--color-text, #1a1a1a);
	}

	.step.current .step-label {
		color: var(--color-accent, #c45a3b);
	}

	.is-ready .step.current .step-label {
		color: var(--color-success, #16a34a);
	}

	.step-cs {
		font-size: 10px;
		color: var(--color-text-muted, #999);
	}

	/* Order lines */
	.lines {
		padding: var(--space-4, 1rem);
		border-top: 1px solid var(--color-border, #e5e5e5);
		display: flex;
		flex-direction: column;
		gap: var(--space-3, 0.75rem);
	}

	.line {
		display: flex;
		gap: var(--space-3, 0.75rem);
		align-items: baseline;
	}

	.line-qty {
		font-weight: 700;
		color: var(--color-text, #1a1a1a);
		min-width: 28px;
	}

	.line-body {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.line-name {
		font-weight: 600;
		font-size: var(--text-body, 1rem);
	}

	.line-mods {
		font-size: var(--text-xs, 0.75rem);
		color: var(--color-text-muted, #666);
	}

	.line-note {
		font-size: var(--text-xs, 0.75rem);
		font-style: italic;
		color: var(--color-accent, #c45a3b);
	}

	.line-price {
		font-weight: 600;
	}

	.line.total {
		border-top: 1px solid var(--color-border, #e5e5e5);
		padding-top: var(--space-3, 0.75rem);
		font-size: var(--text-lg, 1.125rem);
		font-weight: 700;
	}

	.placeholder {
		text-align: center;
		color: var(--color-text-muted, #666);
		padding: var(--space-5, 1.5rem);
		margin: 0;
		border-top: 1px solid var(--color-border, #e5e5e5);
	}

	.provenance-slot {
		padding: 0 var(--space-4, 1rem) var(--space-4, 1rem);
		border-top: 1px solid var(--color-border, #e5e5e5);
		padding-top: var(--space-4, 1rem);
	}

	.pay-slot {
		padding: var(--space-4, 1rem);
		border-top: 1px solid var(--color-border, #e5e5e5);
	}

	.paid-badge {
		margin: 0;
		text-align: center;
		font-weight: 700;
		color: var(--color-success, #16a34a);
		padding: var(--space-2, 0.5rem);
	}

	.refunded-badge {
		margin: 0;
		text-align: center;
		font-weight: 700;
		color: var(--text-muted, #525252);
		padding: var(--space-2, 0.5rem);
	}

	.paid-badge .badge-cs,
	.refunded-badge .badge-cs {
		font-weight: 500;
		opacity: 0.75;
	}

	/* Actions */
	.actions {
		display: flex;
		gap: var(--space-2, 0.5rem);
		padding: var(--space-4, 1rem);
		border-top: 1px solid var(--color-border, #e5e5e5);
		background: rgba(0, 0, 0, 0.02);
	}

	.btn {
		flex: 1;
		min-height: 44px;
		padding: var(--space-3, 0.75rem);
		border: none;
		border-radius: var(--radius-md, 8px);
		font-size: var(--text-body, 1rem);
		font-weight: 600;
		cursor: pointer;
		transition: transform var(--anim-duration-quick, 200ms) var(--anim-ease-enter, ease);
	}

	.btn:active {
		transform: scale(0.98);
	}

	.btn.ghost {
		background: rgba(0, 0, 0, 0.06);
		color: var(--color-text, #1a1a1a);
	}

	.btn.primary {
		background: var(--color-accent, #c45a3b);
		color: #fff;
	}

	@media (prefers-reduced-motion: reduce) {
		.status-card,
		.hero-icon.pulse,
		.node {
			animation: none;
			transition: none;
		}
	}
</style>
