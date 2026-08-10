<script lang="ts">
	import { browser } from '$app/environment';
	import { onMount } from 'svelte';
	import { t } from '$lib/i18n/store';
	import { useQuery, useAdminMutation, useAdminAction } from '$lib/convex';
	import { adminSession } from '$lib/auth/session';
	import { api } from '../../../../convex/_generated/api';
	import type { Id } from '../../../../convex/_generated/dataModel';
	import { formatOrderNumber } from '$lib/domain/orderNumber';
	import ProvenanceChip from '$lib/components/order/ProvenanceChip.svelte';

	const ordersQ = browser ? useQuery(api.kds.listKitchen) : null;
	const advance = browser ? useAdminMutation(api.kds.advance) : null;
	const complete = browser ? useAdminMutation(api.kds.complete) : null;
	const markCashPaid = browser ? useAdminMutation(api.paymentState.markCashPaid) : null;
	const refund = browser ? useAdminAction(api.payments.refundOrder) : null;
	const reprint = browser ? useAdminMutation(api.print.reprint) : null;

	$: orders = $ordersQ ?? [];
	// Print status for every ticket on the board, keyed by `${orderId}:${jobType}`.
	// Re-runs whenever the order set changes so chips stay live as the drain prints.
	const printQ = browser
		? useQuery(
				api.print.printStatus,
				{ orderIds: orders.map((o) => o._id) },
			)
		: null;
	$: prints = $printQ ?? [];
	$: printKey = (orderId: string, jobType: string) => `${orderId}:${jobType}`;
	$: statusFor = (orderId: string, jobType: string) =>
		prints.find((p) => p.orderId === orderId && p.jobType === jobType)?.status ?? 'none';
	function chipText(status: string): string {
		if (status === 'done') return $t.aoPrintDone;
		if (status === 'queued' || status === 'printing') return $t.aoPrintQueued;
		if (status === 'failed') return $t.aoPrintFailed;
		return $t.aoPrintNone;
	}
	// Money actions (cash settle, refund) are manager+; the server enforces this
	// too — this only hides controls a waiter/kitchen account couldn't use.
	$: canSettle = $adminSession?.user.role === 'owner' || $adminSession?.user.role === 'manager';

	// Pay badge text: "Paid · card" / "Refunded" / "Unpaid".
	function payLabel(o: { paymentStatus: string; paymentMethod: string | null }): string {
		if (o.paymentStatus === 'refunded') return $t.aoPayRefunded;
		if (o.paymentStatus === 'paid') {
			const method = o.paymentMethod === 'cash' ? $t.aoPayCash : o.paymentMethod === 'card' ? $t.aoPayCard : '';
			return method ? `${$t.aoPayPaid} · ${method}` : $t.aoPayPaid;
		}
		return $t.aoPayUnpaid;
	}

	async function doRefund(orderId: Id<'customerOrders'>) {
		const reason = browser ? window.prompt($t.aoRefundReason) : null;
		if (!reason || !reason.trim()) return;
		await act(() => refund?.({ orderId, reason: reason.trim() }));
	}

	// Live "time since submitted" ticker for aging cues.
	let now = Date.now();
	onMount(() => {
		const id = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(id);
	});
	function mins(ts: number) {
		return Math.floor((now - ts) / 60000);
	}

	type Stage = 'new' | 'preparing' | 'ready' | 'served';
	const columns: { key: Stage }[] = [
		{ key: 'new' },
		{ key: 'preparing' },
		{ key: 'ready' },
		{ key: 'served' }
	];
	$: colTitle = {
		new: $t.aoBoardColNew,
		preparing: $t.aoBoardColPreparing,
		ready: $t.aoBoardColReady,
		served: $t.aoBoardColServed
	} satisfies Record<Stage, string>;
	function stageOf(o: { kdsStatus: string | null }): Stage {
		return (o.kdsStatus as Stage) ?? 'new';
	}

	// The number the kitchen calls out. Sourced style (Q47/S47/SP3) so staff can
	// tell channels apart at a glance; '—' until a legacy order gets stamped.
	function orderNum(o: {
		dailyNumber: number | null;
		dayKey: string | null;
		source: string;
		channel: string;
	}): string {
		if (o.dailyNumber == null) return '—';
		return formatOrderNumber(
			{
				dailyNumber: o.dailyNumber,
				dayKey: o.dayKey ?? undefined,
				source: o.source as 'qr' | 'staff' | 'online',
				channel: o.channel as 'main' | 'special',
			},
			'sourced',
		);
	}
	$: byStage = (s: Stage) => orders.filter((o) => stageOf(o) === s);

	let busy = false;
	async function act(fn: (() => unknown) | null) {
		if (!fn || busy) return;
		busy = true;
		try {
			await fn();
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head><title>{$t.aoBoardDocTitle}</title></svelte:head>

<div class="kds">
	<header class="head">
		<h1>{$t.aoBoardTitle}</h1>
		<p class="muted">{orders.length} {$t.aoBoardActive} · {$t.aoBoardLive}</p>
	</header>

	<div class="cols">
		{#each columns as col (col.key)}
			<section class="col">
				<h2 class="col-title">{colTitle[col.key]} <span class="count">{byStage(col.key).length}</span></h2>
				<div class="tickets">
					{#each byStage(col.key) as o (o._id)}
						{@const age = mins(o.createdAt)}
						<article class="ticket" class:warn={age >= 8 && col.key !== 'served'} class:late={age >= 15 && col.key !== 'served'}>
							<div class="ticket-top">
								<span class="num" class:special={o.channel === 'special'}>{orderNum(o)}</span>
								<span class="table">{o.tableNumber ? `${$t.aoTable} ${o.tableNumber}` : o.source}</span>
								<span class="pay" class:pay-paid={o.paymentStatus === 'paid'} class:pay-refunded={o.paymentStatus === 'refunded'}>{payLabel(o)}</span>
								<span class="age">{age}m</span>
							</div>
							<ul class="lines">
								{#each o.items as it}
									<li>
										<span class="qty">{it.quantity}×</span> {it.name}
										{#if it.note}<span class="note">📝 {it.note}</span>{/if}
									</li>
								{/each}
							</ul>
							<div class="ticket-actions">
								{#if col.key === 'new'}
									<button class="btn" disabled={busy} on:click={() => act(() => advance?.({ orderId: o._id, to: 'preparing' }))}>{$t.aoBtnStart}</button>
								{:else if col.key === 'preparing'}
									<button class="btn" disabled={busy} on:click={() => act(() => advance?.({ orderId: o._id, to: 'ready' }))}>{$t.aoBtnReady}</button>
								{:else if col.key === 'ready'}
									<button class="btn" disabled={busy} on:click={() => act(() => advance?.({ orderId: o._id, to: 'served' }))}>{$t.aoBtnServe}</button>
								{:else}
									<button class="btn btn-done" disabled={busy} on:click={() => act(() => complete?.({ orderId: o._id }))}>{$t.aoBtnComplete}</button>
								{/if}
							</div>
							{#if canSettle}
								<div class="ticket-pay-actions">
									{#if o.paymentStatus === 'unpaid'}
										<button class="btn-sm" disabled={busy} on:click={() => act(() => markCashPaid?.({ orderId: o._id }))}>{$t.aoBtnCash}</button>
									{:else if o.paymentStatus === 'paid'}
										<button class="btn-sm btn-refund" disabled={busy} on:click={() => doRefund(o._id)}>{$t.aoBtnRefund}</button>
									{/if}
								</div>
							{/if}
							<div class="ticket-print">
								<span class="print-chip" class:print-done={statusFor(o._id, 'kitchen_ticket') === 'done'} class:print-fail={statusFor(o._id, 'kitchen_ticket') === 'failed'}>
									🎫 {chipText(statusFor(o._id, 'kitchen_ticket'))}
								</span>
								<button class="btn-sm" disabled={busy} on:click={() => act(() => reprint?.({ orderId: o._id, jobType: 'kitchen_ticket' }))}>{$t.aoBtnReprintTicket}</button>
							</div>
							{#if o.paymentStatus === 'paid'}
								<div class="ticket-print">
									<span class="print-chip" class:print-done={statusFor(o._id, 'receipt') === 'done'} class:print-fail={statusFor(o._id, 'receipt') === 'failed'}>
										🧾 {chipText(statusFor(o._id, 'receipt'))}
									</span>
									<button class="btn-sm" disabled={busy} on:click={() => act(() => reprint?.({ orderId: o._id, jobType: 'receipt' }))}>{$t.aoBtnReprintReceipt}</button>
								</div>
							{/if}
							<div class="ticket-prov">
								<ProvenanceChip orderId={o._id} />
							</div>
						</article>
					{/each}
					{#if byStage(col.key).length === 0}
						<p class="empty muted small">—</p>
					{/if}
				</div>
			</section>
		{/each}
	</div>
</div>

<style>
	/* Fit above the fixed admin command bar (38px) so the served column's last
	   ticket never hides behind it. */
	.kds { padding: var(--space-4, 1.5rem); height: calc(100dvh - 38px); display: flex; flex-direction: column; }
	.head { display: flex; align-items: baseline; gap: 1rem; margin-bottom: 1rem; }
	h1 { font-size: var(--text-2xl, 1.5rem); margin: 0; }
	.muted { color: var(--text-muted, #525252); }
	.small { font-size: var(--text-sm, 0.875rem); }
	.cols { display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; flex: 1; min-height: 0; }
	.col { display: flex; flex-direction: column; min-height: 0; background: var(--surface, #fafafa); border: 1px solid var(--border, #e5e5e5); border-radius: var(--radius-lg, 0.75rem); padding: 0.75rem; }
	.col-title { font-size: var(--text-sm, 0.875rem); text-transform: uppercase; letter-spacing: 0.05em; color: var(--text-muted, #525252); margin: 0 0 0.75rem; display: flex; justify-content: space-between; }
	.count { background: var(--text, #1a1a1a); color: #fff; border-radius: 999px; padding: 0 0.5rem; font-size: var(--text-xs, 0.75rem); }
	.tickets { display: flex; flex-direction: column; gap: 0.75rem; overflow-y: auto; min-height: 0; }
	.ticket { background: #fff; border: 1px solid var(--border, #e5e5e5); border-left: 4px solid var(--accent, #2563eb); border-radius: var(--radius-md, 0.5rem); padding: 0.75rem; }
	.ticket.warn { border-left-color: #d97706; }
	.ticket.late { border-left-color: var(--unavailable, #dc2626); }
	.ticket-prov { margin-top: 0.5rem; }
	.ticket-top { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem; }
	.num { font-weight: 800; font-variant-numeric: tabular-nums; background: var(--text, #1a1a1a); color: #fff; border-radius: var(--radius-sm, 0.375rem); padding: 0 0.4rem; font-size: var(--text-sm, 0.875rem); }
	.num.special { background: #d97706; }
	.table { font-weight: 700; margin-right: auto; }
	.age { font-size: var(--text-xs, 0.75rem); color: var(--text-muted, #525252); font-variant-numeric: tabular-nums; }
	.lines { margin: 0 0 0.6rem; font-size: var(--text-sm, 0.875rem); display: flex; flex-direction: column; gap: 0.15rem; }
	.qty { font-weight: 600; color: var(--text, #1a1a1a); }
	.note { display: block; margin-left: 1.4rem; font-size: var(--text-xs, 0.75rem); font-style: italic; color: #b45309; }
	.btn { width: 100%; padding: 0.4rem 0.6rem; border: 1px solid var(--border, #e5e5e5); border-radius: var(--radius-md, 0.5rem); background: var(--text, #1a1a1a); color: #fff; font-size: var(--text-sm); font-weight: 500; cursor: pointer; }
	.btn:disabled { opacity: 0.5; }
	.btn-done { background: var(--available, #16a34a); }
	.pay { font-size: var(--text-xs, 0.75rem); font-weight: 600; color: var(--text-muted, #525252); border: 1px solid var(--border, #e5e5e5); border-radius: 999px; padding: 0 0.45rem; white-space: nowrap; }
	.pay.pay-paid { color: var(--available, #16a34a); border-color: currentColor; }
	.pay.pay-refunded { color: var(--unavailable, #dc2626); border-color: currentColor; }
	.ticket-pay-actions { margin-top: 0.4rem; display: flex; gap: 0.4rem; }
	.btn-sm { flex: 1; padding: 0.3rem 0.5rem; border: 1px solid var(--border, #e5e5e5); border-radius: var(--radius-md, 0.5rem); background: #fff; color: var(--text, #1a1a1a); font-size: var(--text-xs, 0.75rem); font-weight: 600; cursor: pointer; }
	.btn-sm:disabled { opacity: 0.5; }
	.btn-sm.btn-refund { color: var(--unavailable, #dc2626); border-color: currentColor; }
	.ticket-print { margin-top: 0.4rem; display: flex; align-items: center; gap: 0.4rem; }
	.print-chip { font-size: var(--text-xs, 0.75rem); font-weight: 600; color: var(--text-muted, #525252); border: 1px solid var(--border, #e5e5e5); border-radius: 999px; padding: 0.05rem 0.45rem; white-space: nowrap; }
	.print-chip.print-done { color: var(--available, #16a34a); border-color: currentColor; }
	.print-chip.print-fail { color: var(--unavailable, #dc2626); border-color: currentColor; }
	.empty { text-align: center; padding: 1rem 0; }
</style>
