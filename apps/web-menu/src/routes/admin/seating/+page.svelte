<script lang="ts">
	import { browser } from '$app/environment';
	import { t } from '$lib/i18n/store';
	import QRCode from 'qrcode';
	import { toastSuccess, toastError } from '$lib/stores/toast';
	import { env as publicEnv } from '$env/dynamic/public';
	import { useQuery, useAdminMutation } from '$lib/convex';
	import { adminSession } from '$lib/auth/session';
	import { api } from '../../../../convex/_generated/api';
	import type { Doc, Id } from '../../../../convex/_generated/dataModel';
	import { statusBadge } from '$lib/ui/variants';
	import FloorPlanEditor from '$lib/components/admin/FloorPlanEditor.svelte';
	import TableListView from '$lib/components/admin/TableListView.svelte';

	const floorsQ = browser ? useQuery(api.tables.listFloors) : null;
	const tablesQ = browser ? useQuery(api.tables.listTables) : null;
	const codesQ = browser ? useQuery(api.qrCodes.listActive) : null;
	const sessionsQ = browser ? useQuery(api.seating.listOpenSessions) : null;

	const generateForTable = browser ? useAdminMutation(api.qrCodes.generateForTable) : null;
	const rotate = browser ? useAdminMutation(api.qrCodes.rotate) : null;
	const deactivate = browser ? useAdminMutation(api.qrCodes.deactivate) : null;
	const bulkGenerate = browser ? useAdminMutation(api.qrCodes.bulkGenerate) : null;
	const seedSeating = browser ? useAdminMutation(api.tables.seedSeating) : null;

	$: floors = $floorsQ ?? [];
	$: tables = $tablesQ ?? [];
	$: codes = $codesQ ?? [];
	$: openSessions = $sessionsQ ?? [];
	$: openSessionByTable = new Map(openSessions.map((s) => [s.tableId as string, s]));

	// token -> { code, qrSvg } for quick lookup + printable QR.
	$: codeByTable = new Map(codes.map((c) => [c.tableId as string, c]));

	// The printed QR must encode a host the GUEST's phone can reach. In
	// production PUBLIC_QR_BASE_URL pins the canonical origin. In local dev,
	// `location.origin` is localhost (unreachable from a phone), so we detect
	// the LAN IP via WebRTC and use that — phones on the same WiFi can then
	// scan and reach the Vite dev server.
	let lanIp = '';
	async function detectLanIp(): Promise<string> {
		try {
			const pc = new RTCPeerConnection({ iceServers: [] });
			pc.createDataChannel('');
			const offer = await pc.createOffer();
			await pc.setLocalDescription(offer);
			return new Promise((resolve) => {
				pc.onicecandidate = (e) => {
					if (!e.candidate) { resolve(''); return; }
					const match = /([0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3}\.[0-9]{1,3})/.exec(e.candidate.candidate);
					if (match && !match[1].startsWith('0.') && match[1] !== '127.0.0.1') {
						resolve(match[1]);
						pc.close();
					}
				};
				setTimeout(() => { resolve(''); pc.close(); }, 1000);
			});
		} catch {
			return '';
		}
	}

	const explicitBase = publicEnv.PUBLIC_QR_BASE_URL || '';
	const isLocalhost = browser && (location.hostname === 'localhost' || location.hostname === '127.0.0.1');

	// Effective QR base: explicit > LAN IP (local dev) > location.origin
	$: qrBase = explicitBase || (isLocalhost && lanIp ? `http://${lanIp}${location.port ? ':' + location.port : ''}` : (browser ? location.origin : ''));
	$: if (browser && isLocalhost && !lanIp) detectLanIp().then((ip) => { lanIp = ip; });

	let qrSvgs: Record<string, string> = {};
	async function genQr(token: string) {
		const url = `${qrBase}/t/${token}`;
		qrSvgs[token] = await QRCode.toString(url, { type: 'svg', margin: 1, width: 150 });
		qrSvgs = qrSvgs;
	}
	$: if (browser && qrBase) for (const c of codes) if (!qrSvgs[c.token]) genQr(c.token);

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

	/** Run a named action with quiet toast feedback — success or failure. */
	async function act(label: string, fn: () => unknown) {
		try {
			await fn();
			toastSuccess(label);
		} catch (e) {
			toastError(e instanceof Error ? e.message : label + ' failed');
		}
	}

	function tablesOnFloor(floorId: Id<'floorPlans'>) {
		return tables.filter((t) => t.floorId === floorId);
	}

	// 'list' = sortable management cockpit; 'qr' = printable card grid; 'plan' = editor.
	let view: 'list' | 'qr' | 'plan' = 'list';
</script>

<svelte:head><title>{$t.aoSeatingDocTitle}</title></svelte:head>

<div class="seating">
	<header class="head">
		<div>
			<h1>{$t.aoSeatingTitle}</h1>
			<p class="muted">{tables.length} {$t.aoSeatingTables} · {codes.length} {$t.aoSeatingActiveCodes}</p>
			<p class="muted small">{$t.aoSeatingCodesPointTo} <code>{qrBase}/t/…</code></p>
			{#if isLocalhost && lanIp}
				<p class="dev-hint">📱 Dev mode: QR codes point to <strong>http://{lanIp}:{location.port}</strong> — scan from any phone on this WiFi.</p>
			{:else if isLocalhost}
				<p class="dev-hint warn">📱 Detecting LAN IP for phone scanning…</p>
			{/if}
		</div>
		<div class="actions">
			{#if floors.length === 0}
				<button class="btn" disabled={busy} on:click={() => act('Seeded', () => seedSeating?.({}))}>{$t.aoSeatingSeed}</button>
			{/if}
			<button class="btn" disabled={busy} on:click={() => act('Generated', () => bulkGenerate?.({}))}>{$t.aoSeatingGenMissing}</button>
			<button class="btn btn-ghost" on:click={() => window.print()}>{$t.aoSeatingPrint}</button>
			<span class="view-toggle">
				<button class="btn btn-sm" class:active={view === 'list'} on:click={() => (view = 'list')}>{$t.aoListTitle}</button>
				<button class="btn btn-sm" class:active={view === 'qr'} on:click={() => (view = 'qr')}>{$t.aoSeatingTitle}</button>
				<button class="btn btn-sm" class:active={view === 'plan'} on:click={() => (view = 'plan')}>{$t.aoFloorPlan}</button>
			</span>
		</div>
	</header>

	{#if view === 'list'}
		<TableListView {floors} {tables} codes={codes} openSessions={openSessions} role={$adminSession?.user.role ?? 'kitchen'} />
	{:else if view === 'plan'}
		<FloorPlanEditor
			{floors}
			{tables}
			activeCodeByTable={codeByTable}
			openSessionByTable={openSessionByTable}
		/>
	{:else}
		{#each floors as floor (floor._id)}
			<section class="floor">
				<h2 class="floor-name">{floor.name} <span class="muted">· {tablesOnFloor(floor._id).length} {$t.aoSeatingTables}</span></h2>
				<div class="grid">
					{#each tablesOnFloor(floor._id) as table (table._id)}
						{@const code = codeByTable.get(table._id)}
						<article class="card">
							<div class="card-top">
								<span class="label">
									{table.label}
									{#if openSessionByTable.has(table._id)}
										<span class="session-dot" title="Open session"></span>
									{/if}
								</span>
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
									<button class="btn btn-sm" disabled={busy} on:click={() => act('QR rotated', () => rotate?.({ tableId: table._id }))}>{$t.aoSeatingRotate}</button>
									<button class="btn btn-sm btn-danger" disabled={busy} on:click={() => act('QR deactivated', () => deactivate?.({ qrCodeId: code._id }))}>{$t.aoSeatingDeactivate}</button>
								</div>
							{:else}
								<button class="btn btn-sm" disabled={busy} on:click={() => act('QR generated', () => generateForTable?.({ tableId: table._id }))}>{$t.aoSeatingGenerateQr}</button>
							{/if}
						</article>
					{/each}
				</div>
			</section>
		{/each}
	{/if}
</div>

<style>
	.seating { padding: var(--space-4, 1.5rem); max-width: 80rem; margin: 0 auto; }
	.head { display: flex; flex-wrap: wrap; gap: 1rem; align-items: flex-end; justify-content: space-between; margin-bottom: 2rem; }
	h1 { font-size: var(--text-2xl, 1.5rem); margin: 0; }
	.muted { color: var(--text-muted, #525252); }
	.small { font-size: var(--text-sm, 0.875rem); }
	.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
	.view-toggle { display: inline-flex; border: 1px solid var(--border, #e5e5e5); border-radius: var(--radius-md, 0.5rem); overflow: hidden; }
	.view-toggle .btn { border: none; border-radius: 0; background: var(--bg, #fff); color: var(--text-muted, #525252); }
	.view-toggle .btn.active { background: var(--text, #1a1a1a); color: #fff; }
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
	.session-dot {
		display: inline-block;
		width: 8px;
		height: 8px;
		border-radius: 999px;
		background: var(--available, #16a34a);
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--available, #16a34a) 25%, transparent);
		animation: pulse-dot 2s ease-in-out infinite;
	}
	@keyframes pulse-dot {
		0%, 100% { opacity: 1; }
		50% { opacity: 0.5; }
	}

	.dev-hint {
		margin: 0.25rem 0 0;
		padding: 0.35rem 0.6rem;
		border-radius: var(--radius-sm, 0.375rem);
		background: rgba(22, 163, 74, 0.1);
		color: var(--available, #16a34a);
		font-size: var(--text-sm, 0.875rem);
		font-weight: 500;
	}
	.dev-hint.warn {
		background: rgba(245, 158, 11, 0.1);
		color: #b45309;
	}

	@media print {
		.actions, .btn { display: none !important; }
		.card { break-inside: avoid; }
	}
</style>
