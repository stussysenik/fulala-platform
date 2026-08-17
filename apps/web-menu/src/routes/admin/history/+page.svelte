<script lang="ts">
	import { browser } from '$app/environment';
	import { t, locale } from '$lib/i18n/store';
	import { useQuery } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import ProvenanceChip from '$lib/components/order/ProvenanceChip.svelte';
	import type { Id } from '../../../../convex/_generated/dataModel';

	// Today's serving trends (kitchen speed + demand) and the rolling order
	// history. Both read the tamper-evident ledger underneath (stage timestamps).
	const trendsQ = browser ? useQuery(api.orderAnalytics.dailyTrends, {}) : null;
	const historyQ = browser ? useQuery(api.orderAnalytics.recentHistory, { limit: 100 }) : null;

	$: trends = trendsQ ? $trendsQ : undefined;
	$: summary = trends?.summary ?? null;
	$: rows = (historyQ ? $historyQ : null) ?? [];

	// ── formatters ──────────────────────────────────────────────────────────
	function dur(ms: number | null): string {
		if (ms == null) return '—';
		const s = Math.round(ms / 1000);
		if (s < 60) return `${s}s`;
		const m = Math.floor(s / 60);
		const rem = s % 60;
		if (m < 60) return rem ? `${m}m ${rem}s` : `${m}m`;
		return `${Math.floor(m / 60)}h ${m % 60}m`;
	}
	function clock(at: number): string {
		return new Date(at).toLocaleTimeString($locale, { hour: '2-digit', minute: '2-digit' });
	}
	function dayLabel(dayKey: string): string {
		return new Date(`${dayKey}T12:00:00`).toLocaleDateString($locale, {
			weekday: 'short',
			day: 'numeric',
			month: 'short',
		});
	}
	function hourLabel(h: number): string {
		return `${String(h).padStart(2, '0')}h`;
	}

	// Group the rolling history into day sections; within a day, attach the gap
	// since the previous (older) order so staff can see the rhythm of the service.
	type Row = (typeof rows)[number];
	$: dayGroups = (() => {
		const groups: { dayKey: string; orders: { row: Row; gapMs: number | null }[] }[] = [];
		for (let i = 0; i < rows.length; i++) {
			const row = rows[i];
			const key = row.dayKey ?? '—';
			let group = groups.find((g) => g.dayKey === key);
			if (!group) {
				group = { dayKey: key, orders: [] };
				groups.push(group);
			}
			const older = rows[i + 1];
			const gapMs = older && older.dayKey === row.dayKey ? row.createdAt - older.createdAt : null;
			group.orders.push({ row, gapMs });
		}
		return groups;
	})();

	// Scale by-hour bars to the busiest hour.
	$: peakCount = summary ? Math.max(1, ...summary.byHour.map((h) => h.count)) : 1;

	let openId: string | null = null;
	function toggle(id: string) {
		openId = openId === id ? null : id;
	}
</script>

<svelte:head><title>{$t.aoHistoryDocTitle}</title></svelte:head>

<div class="history">
	<header class="head">
		<h1>{$t.aoHistoryTitle}</h1>
		<p class="muted">{$t.aoHistorySubtitle}</p>
	</header>

	<!-- ── Trends dashboard (today) ─────────────────────────────────────── -->
	{#if summary}
		<section class="dash" aria-label={$t.aoHistoryTrendsLabel}>
			<div class="stat-grid">
				<div class="stat">
					<span class="stat-num">{summary.orderCount}</span>
					<span class="stat-label">{$t.aoHistoryOrdersToday}</span>
				</div>
				<div class="stat">
					<span class="stat-num">{summary.totalRevenue.toLocaleString('cs-CZ')}<small> Kč</small></span>
					<span class="stat-label">{$t.aoHistoryRevenue}</span>
				</div>
				<div class="stat">
					<span class="stat-num">{summary.peakHour != null ? hourLabel(summary.peakHour) : '—'}</span>
					<span class="stat-label">{$t.aoHistoryPeakHour}</span>
				</div>
				<div class="stat">
					<span class="stat-num">{dur(summary.prep.avgMs)}</span>
					<span class="stat-label">{$t.aoHistoryAvgPrep} <span class="p90">p90 {dur(summary.prep.p90Ms)}</span></span>
				</div>
				<div class="stat">
					<span class="stat-num">{dur(summary.handoff.avgMs)}</span>
					<span class="stat-label">{$t.aoHistoryAvgHandoff} <span class="p90">p90 {dur(summary.handoff.p90Ms)}</span></span>
				</div>
			</div>

			<div class="panels">
				<div class="panel">
					<h2 class="panel-title">{$t.aoHistoryByHour}</h2>
					{#if summary.byHour.length}
						<div class="bars">
							{#each summary.byHour as h (h.hour)}
								<div class="bar-col">
									<div class="bar" style="height: {(h.count / peakCount) * 100}%" title="{h.count} {$t.aoHistoryOrdersWord}"></div>
									<span class="bar-x">{hourLabel(h.hour)}</span>
									<span class="bar-n">{h.count}</span>
								</div>
							{/each}
						</div>
					{:else}
						<p class="muted small">{$t.aoHistoryNoOrdersToday}</p>
					{/if}
				</div>

				<div class="panel">
					<h2 class="panel-title">{$t.aoHistoryTopItems}</h2>
					{#if summary.topItems.length}
						<ol class="top">
							{#each summary.topItems as it (it.name)}
								<li><span class="top-name">{it.name}</span><span class="top-qty">×{it.quantity}</span></li>
							{/each}
						</ol>
					{:else}
						<p class="muted small">—</p>
					{/if}
				</div>

				<div class="panel">
					<h2 class="panel-title">{$t.aoHistorySlowestPrep}</h2>
					{#if summary.slowest.length}
						<ol class="top">
							{#each summary.slowest as s (s.orderNumber)}
								<li><span class="top-name">{s.orderNumber}</span><span class="top-qty">{dur(s.prepMs)}</span></li>
							{/each}
						</ol>
					{:else}
						<p class="muted small">—</p>
					{/if}
				</div>
			</div>
		</section>
	{:else}
		<p class="muted">{$t.aoHistoryLoading}</p>
	{/if}

	<!-- ── Rolling history, grouped by day ──────────────────────────────── -->
	<section class="ledger" aria-label={$t.aoHistoryListLabel}>
		{#each dayGroups as group (group.dayKey)}
			<div class="day">
				<h2 class="day-head">{group.dayKey === '—' ? $t.aoHistoryUnknownDay : dayLabel(group.dayKey)}</h2>
				<ul class="orders">
					{#each group.orders as { row, gapMs } (row._id)}
						<li class="order">
							<button type="button" class="order-row" on:click={() => toggle(row._id)} aria-expanded={openId === row._id}>
								<span class="o-num" class:special={row.orderNumber.startsWith('SP')}>{row.orderNumber}</span>
								<span class="o-time">{clock(row.createdAt)}</span>
								<span class="o-meta">{row.itemCount} {row.itemCount === 1 ? $t.aoHistoryItem : $t.aoHistoryItems}{row.tableNumber ? ` · ${$t.aoTable} ${row.tableNumber}` : ` · ${row.source}`}</span>
								<span class="o-total">{row.total.toLocaleString('cs-CZ')} Kč</span>
								<span class="o-status" data-status={row.status}>{row.kdsStatus ?? row.status}</span>
								{#if gapMs != null}<span class="o-gap" title={$t.aoHistoryGapTitle}>+{dur(gapMs)}</span>{/if}
							</button>
							{#if openId === row._id}
								<div class="order-detail">
									<ProvenanceChip orderId={row._id as Id<'customerOrders'>} open />
								</div>
							{/if}
						</li>
					{/each}
				</ul>
			</div>
		{:else}
			<p class="muted">{$t.aoHistoryNoOrders}</p>
		{/each}
	</section>
</div>

<style>
	.history {
		padding: 1rem;
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
		max-width: 1100px;
	}
	.head { display: flex; align-items: baseline; justify-content: space-between; gap: 0.75rem; }
	.head h1 { margin: 0; font-size: 1.4rem; }
	.muted { color: var(--color-text-muted, #6b7280); margin: 0; }
	.small { font-size: 0.8rem; }

	/* Stat cards */
	.stat-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
		gap: 0.75rem;
	}
	.stat {
		background: var(--color-surface, #fff);
		border: 1px solid var(--color-border, #e5e7eb);
		border-radius: var(--radius-md, 0.5rem);
		padding: 0.85rem 1rem;
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}
	.stat-num { font-size: 1.5rem; font-weight: 800; font-variant-numeric: tabular-nums; }
	.stat-num small { font-size: 0.8rem; font-weight: 600; color: var(--color-text-muted, #6b7280); }
	.stat-label { font-size: 0.78rem; color: var(--color-text-muted, #6b7280); }
	.p90 { opacity: 0.7; margin-left: 0.25rem; }

	/* Panels */
	.panels {
		display: grid;
		grid-template-columns: 2fr 1fr 1fr;
		gap: 0.75rem;
		margin-top: 0.75rem;
	}
	@media (max-width: 720px) { .panels { grid-template-columns: 1fr; } }
	.panel {
		background: var(--color-surface, #fff);
		border: 1px solid var(--color-border, #e5e7eb);
		border-radius: var(--radius-md, 0.5rem);
		padding: 0.85rem 1rem;
	}
	.panel-title { margin: 0 0 0.6rem; font-size: 0.82rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--color-text-muted, #6b7280); }

	.bars { display: flex; align-items: flex-end; gap: 0.4rem; height: 110px; }
	.bar-col { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; gap: 0.2rem; height: 100%; }
	.bar { width: 100%; max-width: 28px; min-height: 3px; background: var(--accent, #2563eb); border-radius: 3px 3px 0 0; }
	.bar-x { font-size: 0.65rem; color: var(--color-text-muted, #6b7280); }
	.bar-n { font-size: 0.65rem; font-weight: 700; font-variant-numeric: tabular-nums; }

	.top { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.4rem; }
	.top li { display: flex; justify-content: space-between; gap: 0.5rem; font-size: 0.85rem; }
	.top-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.top-qty { font-weight: 700; font-variant-numeric: tabular-nums; color: var(--accent, #2563eb); flex-shrink: 0; }

	/* Rolling history */
	.ledger { display: flex; flex-direction: column; gap: 1rem; }
	.day-head { margin: 0 0 0.4rem; font-size: 0.85rem; font-weight: 700; color: var(--color-text-muted, #6b7280); position: sticky; top: 0; background: var(--color-bg, #f9fafb); padding: 0.25rem 0; }
	.orders { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.4rem; }
	.order { background: var(--color-surface, #fff); border: 1px solid var(--color-border, #e5e7eb); border-radius: var(--radius-md, 0.5rem); overflow: hidden; }
	.order-row {
		display: grid;
		grid-template-columns: auto auto 1fr auto auto auto;
		align-items: center;
		gap: 0.6rem;
		width: 100%;
		padding: 0.6rem 0.8rem;
		border: none;
		background: transparent;
		cursor: pointer;
		font: inherit;
		text-align: left;
	}
	.order-row:hover { background: rgba(0, 0, 0, 0.02); }
	.o-num { font-weight: 800; font-variant-numeric: tabular-nums; color: var(--accent, #2563eb); }
	.o-num.special { color: #d97706; }
	.o-time { font-variant-numeric: tabular-nums; color: var(--color-text-muted, #6b7280); font-size: 0.85rem; }
	.o-meta { color: var(--color-text-muted, #6b7280); font-size: 0.82rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.o-total { font-weight: 600; font-variant-numeric: tabular-nums; }
	.o-status { font-size: 0.7rem; padding: 0.1rem 0.45rem; border-radius: 999px; background: rgba(0, 0, 0, 0.06); color: var(--color-text-muted, #4b5563); text-transform: capitalize; }
	.o-status[data-status='completed'] { background: rgba(22, 163, 74, 0.12); color: #15803d; }
	.o-gap { font-size: 0.7rem; color: var(--color-text-muted, #9ca3af); font-variant-numeric: tabular-nums; }
	.order-detail { padding: 0.5rem 0.8rem 0.8rem; border-top: 1px solid var(--color-border, #eee); }

	@media (max-width: 640px) {
		.order-row { grid-template-columns: auto 1fr auto; row-gap: 0.2rem; }
		.o-meta, .o-gap { grid-column: 1 / -1; }
	}
</style>
