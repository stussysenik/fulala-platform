<script lang="ts">
	import { browser } from '$app/environment';
	import { t } from '$lib/i18n/store';
	import QRCode from 'qrcode';
	import { env as publicEnv } from '$env/dynamic/public';
	import { useQuery, useAdminMutation } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import type { Doc, Id } from '../../../../convex/_generated/dataModel';
	import { statusBadge } from '$lib/ui/variants';

	const floorsQ = browser ? useQuery(api.tables.listFloors) : null;
	const tablesQ = browser ? useQuery(api.tables.listTables) : null;
	const codesQ = browser ? useQuery(api.qrCodes.listActive) : null;

	const generateForTable = browser ? useAdminMutation(api.qrCodes.generateForTable) : null;
	const rotate = browser ? useAdminMutation(api.qrCodes.rotate) : null;
	const deactivate = browser ? useAdminMutation(api.qrCodes.deactivate) : null;
	const bulkGenerate = browser ? useAdminMutation(api.qrCodes.bulkGenerate) : null;
	const seedSeating = browser ? useAdminMutation(api.tables.seedSeating) : null;

	$: floors = $floorsQ ?? [];
	$: tables = $tablesQ ?? [];
	$: codes = $codesQ ?? [];

	// token -> { code, qrSvg } for quick lookup + printable QR.
	$: codeByTable = new Map(codes.map((c) => [c.tableId as string, c]));

	// The printed QR must encode a host the GUEST's phone can reach — never the
	// admin's `location.origin` (e.g. localhost, a LAN IP, or an internal preview
	// URL), which would make every scanned code dead. PUBLIC_QR_BASE_URL pins the
	// canonical public origin (prod: https://menu.fulala.cz); falls back to the
	// current origin for local dev where the two coincide.
	const qrBase = (browser && (publicEnv.PUBLIC_QR_BASE_URL || location.origin)) || '';
	let qrSvgs: Record<string, string> = {};
	async function genQr(token: string) {
		const url = `${qrBase}/t/${token}`;
		qrSvgs[token] = await QRCode.toString(url, { type: 'svg', margin: 1, width: 150 });
		qrSvgs = qrSvgs;
	}
	$: if (browser) for (const c of codes) if (!qrSvgs[c.token]) genQr(c.token);

	let busy = false;
	async function run(fn: ((args: Record<string, never>) => unknown) | null) {
		if (!fn || busy) return;
		busy = true;
		try {
			await fn({});
		} finally {
			busy = false;
		}
	}

	function tablesOnFloor(floorId: Id<'floorPlans'>) {
		return tables.filter((t) => t.floorId === floorId);
	}
</script>

<svelte:head><title>{$t.aoSeatingDocTitle}</title></svelte:head>

<div class="seating">
	<header class="head">
		<div>
			<h1>{$t.aoSeatingTitle}</h1>
			<p class="muted">{tables.length} {$t.aoSeatingTables} · {codes.length} {$t.aoSeatingActiveCodes}</p>
			<p class="muted small">{$t.aoSeatingCodesPointTo} <code>{qrBase}/t/…</code></p>
		</div>
		<div class="actions">
			{#if floors.length === 0}
				<button class="btn" disabled={busy} on:click={() => run(seedSeating)}>{$t.aoSeatingSeed}</button>
			{/if}
			<button class="btn" disabled={busy} on:click={() => run(bulkGenerate)}>{$t.aoSeatingGenMissing}</button>
			<button class="btn btn-ghost" on:click={() => window.print()}>{$t.aoSeatingPrint}</button>
		</div>
	</header>

	{#each floors as floor (floor._id)}
		<section class="floor">
			<h2 class="floor-name">{floor.name} <span class="muted">· {tablesOnFloor(floor._id).length} {$t.aoSeatingTables}</span></h2>
			<div class="grid">
				{#each tablesOnFloor(floor._id) as table (table._id)}
					{@const code = codeByTable.get(table._id)}
					<article class="card">
						<div class="card-top">
							<span class="label">{table.label}</span>
							<span class={statusBadge({ status: table.status })}>{table.status}</span>
						</div>
						<p class="muted small">{$t.aoSeatingCapacity} {table.capacity}</p>

						<div class="qr">
							{#if code && qrSvgs[code.token]}
								{@html qrSvgs[code.token]}
							{:else}
								<div class="qr-empty muted small">{$t.aoSeatingNoQr}</div>
							{/if}
						</div>

						{#if code}
							<p class="muted small">v{code.version} · {code.scansCount} {$t.aoSeatingScans}</p>
							<div class="row">
								<button class="btn btn-sm" disabled={busy} on:click={() => run(() => rotate?.({ tableId: table._id }))}>{$t.aoSeatingRotate}</button>
								<button class="btn btn-sm btn-danger" disabled={busy} on:click={() => run(() => deactivate?.({ qrCodeId: code._id }))}>{$t.aoSeatingDeactivate}</button>
							</div>
						{:else}
							<button class="btn btn-sm" disabled={busy} on:click={() => run(() => generateForTable?.({ tableId: table._id }))}>{$t.aoSeatingGenerateQr}</button>
						{/if}
					</article>
				{/each}
			</div>
		</section>
	{/each}
</div>

<style>
	.seating { padding: var(--space-4, 1.5rem); max-width: 80rem; margin: 0 auto; }
	.head { display: flex; flex-wrap: wrap; gap: 1rem; align-items: flex-end; justify-content: space-between; margin-bottom: 2rem; }
	h1 { font-size: var(--text-2xl, 1.5rem); margin: 0; }
	.muted { color: var(--text-muted, #525252); }
	.small { font-size: var(--text-sm, 0.875rem); }
	.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
	.btn { padding: 0.5rem 0.85rem; border: 1px solid var(--border, #e5e5e5); border-radius: var(--radius-md, 0.5rem); background: var(--text, #1a1a1a); color: #fff; font-size: var(--text-sm); font-weight: 500; cursor: pointer; }
	.btn:disabled { opacity: 0.5; cursor: not-allowed; }
	.btn-ghost { background: #fff; color: var(--text, #1a1a1a); }
	.btn-sm { padding: 0.35rem 0.6rem; font-size: var(--text-xs, 0.75rem); }
	.btn-danger { background: #fff; color: var(--unavailable, #dc2626); border-color: #fca5a5; }
	.floor { margin-bottom: 2.5rem; }
	.floor-name { font-size: var(--text-xl, 1.25rem); margin: 0 0 1rem; }
	.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 1rem; }
	.card { border: 1px solid var(--border, #e5e5e5); border-radius: var(--radius-lg, 0.75rem); padding: 1rem; display: flex; flex-direction: column; gap: 0.5rem; }
	.card-top { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
	.label { font-size: var(--text-xl, 1.25rem); font-weight: 700; }
	.qr { display: grid; place-items: center; padding: 0.5rem 0; }
	.qr :global(svg) { width: 100%; max-width: 150px; height: auto; }
	.qr-empty { height: 120px; display: grid; place-items: center; border: 1px dashed var(--border, #e5e5e5); border-radius: 0.5rem; width: 100%; }
	.row { display: flex; gap: 0.5rem; flex-wrap: wrap; }

	@media print {
		.actions, .btn { display: none !important; }
		.card { break-inside: avoid; }
	}
</style>
