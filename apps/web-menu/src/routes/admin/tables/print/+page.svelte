<script lang="ts">
	/**
	 * Printable QR sheet. Each active table becomes a card (label + QR + "scan to
	 * order"), laid out in an A4 grid. `page-break-inside: avoid` keeps a card
	 * from being split across a page boundary, so every printed code is whole and
	 * scannable. The on-screen controls are hidden in print via @media print.
	 */
	import { browser } from '$app/environment';
	import { page } from '$app/stores';
	import { useQuery } from '$lib/convex';
	import { api } from '../../../../../convex/_generated/api';
	import QrCode from '$lib/components/qr/QrCode.svelte';

	const tablesQuery = browser ? useQuery(api.tables.listTables, { activeOnly: true }) : null;
	$: tables = tablesQuery ? ($tablesQuery ?? []) : [];

	$: origin = browser ? $page.url.origin : '';
	const orderUrl = (token: string) => `${origin}/order?t=${token}`;

	function printSheet() {
		if (browser) window.print();
	}
</script>

<svelte:head>
	<title>Print Table QR Codes | Fulala</title>
	<style>
		@page {
			size: A4 portrait;
			margin: 12mm;
		}
		@media print {
			.controls {
				display: none !important;
			}
			.sheet {
				box-shadow: none !important;
				border: none !important;
				margin: 0 !important;
				padding: 0 !important;
			}
		}
	</style>
</svelte:head>

<div class="controls">
	<a href="/admin/tables" class="back">← Tables</a>
	<div class="spacer"></div>
	<span class="count">{tables.length} active table{tables.length === 1 ? '' : 's'}</span>
	<button class="print-btn" on:click={printSheet} disabled={tables.length === 0}>Print</button>
</div>

<div class="sheet">
	{#if tables.length === 0}
		<p class="empty">No active tables to print. Add tables in the Tables admin first.</p>
	{:else}
		<div class="qr-grid">
			{#each tables as table (table._id)}
				<div class="qr-card">
					<div class="brand">FULALA</div>
					<div class="table-name">Table {table.label}</div>
					<div class="qr-box">
						<QrCode value={orderUrl(table.token)} size={180} ecLevel="M" />
					</div>
					<div class="cta">Scan to order &amp; pay</div>
					<div class="cta-sub">Naskenujte a objednejte</div>
				</div>
			{/each}
		</div>
	{/if}
</div>

<style>
	.controls {
		display: flex;
		align-items: center;
		gap: var(--space-3, 0.75rem);
		padding: var(--space-3, 0.75rem) var(--space-4, 1rem);
		background: #fff;
		border-bottom: 1px solid #e8e8e4;
		position: sticky;
		top: 0;
		z-index: 10;
	}
	.back {
		color: #6b6b6b;
		text-decoration: none;
		font-size: 0.9rem;
	}
	.spacer {
		flex: 1;
	}
	.count {
		font-family: 'DM Mono', monospace;
		font-size: 0.8rem;
		color: #6b6b6b;
	}
	.print-btn {
		background: #e83636;
		color: #fff;
		border: none;
		padding: 8px 20px;
		border-radius: 8px;
		font-weight: 600;
		cursor: pointer;
	}
	.print-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.sheet {
		max-width: 210mm;
		margin: var(--space-4, 1rem) auto;
		background: #fff;
		padding: 12mm;
		box-shadow: 0 2px 16px rgba(0, 0, 0, 0.08);
		border: 1px solid #eee;
	}
	.empty {
		text-align: center;
		color: #6b6b6b;
		padding: 40px;
	}
	.qr-grid {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 10mm;
	}
	.qr-card {
		page-break-inside: avoid;
		break-inside: avoid;
		border: 1px solid #2c2c2c;
		border-radius: 6px;
		padding: 8mm 6mm;
		text-align: center;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4mm;
	}
	.brand {
		font-family: 'Cormorant Garamond', Georgia, serif;
		font-size: 18pt;
		font-weight: 700;
		letter-spacing: 3px;
		color: #2c2c2c;
	}
	.table-name {
		font-family: 'DM Mono', monospace;
		font-size: 13pt;
		font-weight: 500;
		color: #e83636;
	}
	.qr-box {
		padding: 3mm;
		border: 1px solid #e8e8e4;
		border-radius: 4px;
	}
	.cta {
		font-family: 'Inter', sans-serif;
		font-size: 11pt;
		font-weight: 600;
		color: #2c2c2c;
	}
	.cta-sub {
		font-family: 'Inter', sans-serif;
		font-size: 8.5pt;
		color: #6b6b6b;
		margin-top: -2mm;
	}
</style>
