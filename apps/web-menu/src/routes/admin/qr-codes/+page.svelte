<script lang="ts">
	import { browser } from '$app/environment';
	import { page } from '$app/stores';
	import QRCode from 'qrcode';
	import { env as publicEnv } from '$env/dynamic/public';
	import { useQuery, useAdminMutation } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import { lang } from '$lib/i18n/store';
	import { rotatesIn } from '$lib/qr/rotation';

	const t = (cz: string, en: string) => ($lang === 'en' ? en : cz);

	interface DashboardRow {
		tableId: string;
		label: string;
		floorId: string;
		floorName: string;
		floorLevel: number;
		code: { token: string; createdAt: number } | null;
	}

	const rowsQ = browser ? useQuery(api.qrCodes.listForDashboard) : null;
	const rotate = browser ? useAdminMutation(api.qrCodes.rotate) : null;
	const issue = browser ? useAdminMutation(api.qrCodes.generateForTable) : null;

	$: rows = ($rowsQ ?? []) as DashboardRow[];

	$: floors = [...new Map(rows.map((r) => [r.floorId, { id: r.floorId, name: r.floorName, level: r.floorLevel }])).values()]
		.sort((a, b) => a.level - b.level);

	let selectedFloor = '';
	$: if (!selectedFloor && floors.length > 0) selectedFloor = floors[0].id;
	$: floorRows = rows.filter((r) => r.floorId === selectedFloor);

	const qrBase = (browser && (publicEnv.PUBLIC_QR_BASE_URL || location.origin)) || '';
	let qrSvgs: Record<string, string> = {};
	async function genQr(token: string) {
		qrSvgs[token] = await QRCode.toString(`${qrBase}/t/${token}`, { type: 'svg', margin: 1, width: 150 });
		qrSvgs = qrSvgs;
	}
	$: if (browser) for (const r of floorRows) if (r.code && !qrSvgs[r.code.token]) genQr(r.code.token);

	let busy = false;
	async function run(fn: ((args: any) => unknown) | null | undefined, args: any = {}) {
		if (!fn || busy) return;
		busy = true;
		try {
			await fn(args);
		} finally {
			busy = false;
		}
	}

	function ageLabel(ms: number): string {
		const h = Math.floor(ms / 3_600_000);
		if (h < 1) return t('méně ne hodinu', 'less than an hour');
		if (h < 24) return t(`${h} hodin`, `${h} h`);
		const d = Math.floor(h / 24);
		return t(`${d} dní`, `${d} d`);
	}

	function countdown(ms: number): string {
		if (!isFinite(ms)) return '—';
		if (ms <= 0) return t('vypršelo', 'overdue');
		const h = Math.floor(ms / 3_600_000);
		if (h < 24) return t(`za ${h} h`, `in ${h} h`);
		const d = Math.floor(h / 24);
		return t(`za ${d} d`, `in ${d} d`);
	}

	$: now = Date.now();
	$: void $page; // keep reactivity cheap
</script>

<svelte:head><title>Fulala · {t('QR kódy', 'QR codes')}</title></svelte:head>

<main class="qr-codes">
	<header class="head">
		<div>
			<h1>{t('QR kódy stolů', 'Table QR codes')}</h1>
			<p class="muted">
				{rows.length} {t('stolů', 'tables')} · {t('kódy se automaticky rotujé', 'codes rotate automatically')}
			</p>
			<p class="muted small">{t('Skenuje se:', 'Scan resolves to:')} <code>{qrBase}/t/…</code></p>
		</div>
		<div class="actions">
			<label class="floor-select">
				<span class="muted small">{t('Podlaží', 'Floor')}</span>
				<select bind:value={selectedFloor}>
					{#each floors as f}
						<option value={f.id}>{f.name}</option>
					{/each}
				</select>
			</label>
			<button class="btn btn-ghost" on:click={() => window.print()}>{t('Tisk', 'Print')}</button>
		</div>
	</header>

	<section class="floor">
		<h2 class="floor-name">
			{floors.find((f) => f.id === selectedFloor)?.name ?? '—'}
			<span class="muted">· {floorRows.length} {t('stolů', 'tables')}</span>
		</h2>
		<div class="grid">
			{#each floorRows as r (r.tableId)}
				<article class="card">
					<div class="card-top">
						<span class="label">{r.label}</span>
						{#if r.code}
							<span class="countdown">{countdown(rotatesIn({ createdAt: r.code.createdAt }, 24 * 3_600_000, now))}</span>
						{:else}
							<span class="pill pill-empty">{t('chybí', 'none')}</span>
						{/if}
					</div>

					{#if r.code}
						{#if qrSvgs[r.code.token]}
							<div class="qr">{@html qrSvgs[r.code.token]}</div>
						{:else}
							<div class="qr qr-loading" />
						{/if}
						<p class="muted small">{t('stáří', 'age')} {ageLabel(now - r.code.createdAt)}</p>
						<div class="row">
							<button class="btn btn-sm" disabled={busy} on:click={() => run(rotate, { tableId: r.tableId })}>
								{t('Rotovat nyní', 'Rotate now')}
							</button>
						</div>
					{:else}
						<div class="qr qr-empty muted small">{t('Žádný kód', 'No code')}</div>
						<button class="btn btn-sm" disabled={busy} on:click={() => run(issue, { tableId: r.tableId })}>
							{t('Vydat kód', 'Issue code')}
						</button>
					{/if}
				</article>
			{/each}
		</div>
	</section>
</main>

<style>
	.qr-codes { padding: var(--space-4, 1.5rem); max-width: 80rem; margin: 0 auto; }
	.head { display: flex; flex-wrap: wrap; gap: 1rem; align-items: flex-end; justify-content: space-between; margin-bottom: 2rem; }
	h1 { font-size: var(--text-2xl, 1.5rem); margin: 0; }
	.muted { color: var(--text-muted, #525252); }
	.small { font-size: var(--text-sm, 0.875rem); }
	.actions { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: flex-end; }
	.floor-select { display: flex; flex-direction: column; gap: 0.25rem; }
	select { padding: 0.4rem 0.6rem; border: 1px solid var(--border, #e5e5e5); border-radius: var(--radius-md, 0.5rem); background: #fff; font-size: var(--text-sm); }
	.btn { padding: 0.5rem 0.85rem; border: 1px solid var(--border, #e5e5e5); border-radius: var(--radius-md, 0.5rem); background: var(--text, #1a1a1a); color: #fff; font-size: var(--text-sm); font-weight: 500; cursor: pointer; }
	.btn:disabled { opacity: 0.5; cursor: not-allowed; }
	.btn-ghost { background: #fff; color: var(--text, #1a1a1a); }
	.btn-sm { padding: 0.35rem 0.6rem; font-size: var(--text-xs, 0.75rem); }
	.floor { margin-bottom: 2.5rem; }
	.floor-name { font-size: var(--text-xl, 1.25rem); margin: 0 0 1rem; }
	.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 1rem; }
	.card { border: 1px solid var(--border, #e5e5e5); border-radius: var(--radius-lg, 0.75rem); padding: 1rem; display: flex; flex-direction: column; gap: 0.5rem; }
	.card-top { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
	.label { font-size: var(--text-xl, 1.25rem); font-weight: 700; }
	.countdown { font-size: var(--text-xs, 0.75rem); font-weight: 600; color: var(--text-muted, #525252); }
	.qr { display: grid; place-items: center; padding: 0.5rem 0; }
	.qr :global(svg) { width: 100%; max-width: 150px; height: auto; }
	.qr-loading { height: 150px; }
	.qr-empty { height: 120px; display: grid; place-items: center; border: 1px dashed var(--border, #e5e5e5); border-radius: 0.5rem; width: 100%; }
	.row { display: flex; gap: 0.5rem; flex-wrap: wrap; }
	.pill { display: inline-block; padding: 1px 6px; border-radius: 999px; font-size: 0.6875rem; font-weight: 600; }
	.pill-empty { background: rgba(148, 163, 184, 0.2); color: #64748b; }

	@media print {
		.actions, .btn, .floor-select { display: none !important; }
		.grid { grid-template-columns: repeat(3, 1fr); }
		.card { break-inside: avoid; }
	}
</style>
