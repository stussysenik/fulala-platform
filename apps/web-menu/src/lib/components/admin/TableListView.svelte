<script lang="ts">
	import { browser } from '$app/environment';
	import type { Id } from '../../../../convex/_generated/dataModel';
	import { t } from '$lib/i18n/store';
	import { toastSuccess, toastError } from '$lib/stores/toast';
	import { useAdminMutation } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import { statusBadge } from '$lib/ui/variants';
	import type { Role } from '$lib/domain/staffActions';

	// Structural mirrors of the schema docs (dataModel.d.ts is stale; regenerated
	// only by `npx convex dev`). Local interfaces — non-exported, file-scoped.
	type TableShape = 'round' | 'square' | 'rectangle';
	type TableStatus = 'available' | 'occupied' | 'reserved' | 'cleaning';
	interface TableNode {
		_id: Id<'tables'>;
		label: string;
		floorId: Id<'floorPlans'>;
		capacity: number;
		position: unknown;
		shape: TableShape;
		status: TableStatus;
		activeQrCodeId?: Id<'qrCodes'>;
		isActive: boolean;
	}
	interface FloorDef {
		_id: Id<'floorPlans'>;
		name: string;
		level: number;
	}
	interface QrCodeNode {
		_id: Id<'qrCodes'>;
		token: string;
		tableId: Id<'tables'>;
		version: number;
		scansCount: number;
		isActive: boolean;
	}
	interface SessionNode {
		tableId: Id<'tables'>;
		status: string;
	}

	export let floors: FloorDef[] = [];
	export let tables: TableNode[] = [];
	export let codes: QrCodeNode[] = [];
	export let openSessions: SessionNode[] = [];
	/** Current user's role — UI only. Server `requireRole` is the authority (D4). */
	export let role: Role = 'kitchen';

	/** MANAGER_PLUS gates table/QR CRUD; WAITER_PLUS additionally gates status changes. */
	$: canManage = role === 'owner' || role === 'manager';
	$: canStatus = canManage || role === 'waiter';

	const generateForTable = browser ? useAdminMutation(api.qrCodes.generateForTable) : null;
	const rotate = browser ? useAdminMutation(api.qrCodes.rotate) : null;
	const deactivate = browser ? useAdminMutation(api.qrCodes.deactivate) : null;
	const updateTable = browser ? useAdminMutation(api.tables.updateTable) : null;
	const createTable = browser ? useAdminMutation(api.tables.createTable) : null;
	const deleteTableM = browser ? useAdminMutation(api.tables.deleteTable) : null;
	const setTableStatusM = browser ? useAdminMutation(api.tables.setTableStatus) : null;

	// ── Derived lookups ───────────────────────────────────────────────────────
	$: floorById = new Map(floors.map((f) => [f._id, f]));
	$: codeByTable = new Map(codes.map((c) => [c.tableId, c]));
	$: openSessionByTable = new Map(openSessions.map((s) => [s.tableId, s]));
	$: sortedFloors = [...floors].toSorted((a, b) => a.level - b.level);

	// Top-level store subscription: translations referenced inside function bodies
	// must be subscribed here (Svelte requires store subs at the top level).
	let tr = $t;

	// ── View state ────────────────────────────────────────────────────────────
	let activeFloorId = ''; // '' = all floors
	let sortKey: 'label' | 'capacity' | 'shape' | 'status' = 'label';
	let sortAsc = true;
	let editingId = '';
	let editForm: { label: string; capacity: number; shape: TableShape; status: TableStatus } = {
		label: '',
		capacity: 4,
		shape: 'round',
		status: 'available',
	};
	let showCreate = false;
	let createForm: { floorId: Id<'floorPlans'>; label: string; capacity: number; shape: TableShape } = {
		floorId: '' as Id<'floorPlans'>,
		label: '',
		capacity: 4,
		shape: 'round',
	};
	let busy = false;

	$: if (!createForm.floorId && sortedFloors[0]) createForm.floorId = sortedFloors[0]._id;

	// Floors with their tables, filtered + within-floor sorted. Floors always run
	// low→high level (the room's real order); the sort key orders within each floor.
	$: groups = sortedFloors
		.map((f) => ({
			floor: f,
			tables: tables
				.filter((t) => t.floorId === f._id && (!activeFloorId || t.floorId === activeFloorId))
				.toSorted((a, b) => cmpTables(a, b)),
		}))
		.filter((g) => !activeFloorId || g.floor._id === activeFloorId);

	function cmpTables(a: TableNode, b: TableNode): number {
		let cmp = 0;
		if (sortKey === 'label') cmp = a.label.localeCompare(b.label, 'cs');
		else if (sortKey === 'capacity') cmp = a.capacity - b.capacity;
		else if (sortKey === 'shape') cmp = a.shape.localeCompare(b.shape);
		else if (sortKey === 'status') cmp = a.status.localeCompare(b.status);
		return sortAsc ? cmp : -cmp;
	}

	function toggleSort(key: typeof sortKey) {
		if (sortKey === key) {
			sortAsc = !sortAsc;
		} else {
			sortKey = key;
			sortAsc = true;
		}
	}

	const SHAPES: TableShape[] = ['round', 'square', 'rectangle'];
	const STATUSES: TableStatus[] = ['available', 'occupied', 'reserved', 'cleaning'];

	// ── Actions ───────────────────────────────────────────────────────────────
	// fn may return a promise (mutation) or undefined (guarded optional call);
	// awaiting either is safe. Typed loose so optional-chaining `?.()` compiles.
	async function act(label: string, fn: () => unknown) {
		if (busy) return;
		busy = true;
		try {
			await fn();
			toastSuccess(label);
		} catch (e) {
			toastError(e instanceof Error ? e.message : label + ' failed');
		} finally {
			busy = false;
		}
	}

	function startEdit(t: TableNode) {
		editingId = t._id;
		editForm = { label: t.label, capacity: t.capacity, shape: t.shape, status: t.status };
	}

	function saveEdit(tableId: Id<'tables'>) {
		const f = editForm;
		const table = tables.find((t) => t._id === tableId);
		const patch = updateTable?.({ tableId, label: f.label, capacity: f.capacity, shape: f.shape });
		const statusChange = table && table.status !== f.status
			? setTableStatusM?.({ tableId, status: f.status })
			: Promise.resolve();
		act('Saved', async () => {
			await patch;
			await statusChange;
		}).then(() => (editingId = ''));
	}

	function cycleStatus(t: TableNode) {
		const next: Record<TableStatus, TableStatus> = {
			available: 'occupied',
			occupied: 'reserved',
			reserved: 'cleaning',
			cleaning: 'available',
		};
		const to = next[t.status];
		act(to, () => setTableStatusM?.({ tableId: t._id, status: to }));
	}

	function qrLabel(tableId: Id<'tables'>): string {
		const c = codeByTable.get(tableId);
		return c ? `v${c.version} · ${c.scansCount}` : '';
	}

	function confirmDelete(t: TableNode) {
		const hasQR = codeByTable.has(t._id);
		const hasSession = openSessionByTable.has(t._id);
		if (hasQR || hasSession) {
			const ok = confirm(tr.aoFloorDeleteWarn);
			if (!ok) return;
		}
		act('Deleted', () => deleteTableM?.({ tableId: t._id }));
	}

	function submitCreate() {
		const f = createForm;
		if (!f.floorId || !f.label.trim()) return;
		act('Table added', () =>
			createTable?.({ floorId: f.floorId, label: f.label.trim(), capacity: f.capacity, shape: f.shape, position: { x: 40, y: 40, width: 120, height: 120 } }),
		).then(() => {
			showCreate = false;
			createForm = { floorId: f.floorId, label: '', capacity: 4, shape: 'round' };
			return;
		});
	}

	function shapeLabel(s: TableShape): string {
		return s === 'round' ? tr.aoFloorShapeRound : s === 'square' ? tr.aoFloorShapeSquare : tr.aoFloorShapeRectangle;
	}
	function statusLabel(s: TableStatus): string {
		return s === 'available'
			? tr.aoListStatusAvailable
			: s === 'occupied'
				? tr.aoListStatusOccupied
				: s === 'reserved'
					? tr.aoListStatusReserved
					: tr.aoListStatusCleaning;
	}
</script>

<div class="table-list">
	<!-- ── Toolbar: floor filter + new table ──────────────────────────────── -->
	<div class="toolbar">
		<div class="floor-filter">
			<button class="chip" class:active={activeFloorId === ''} on:click={() => (activeFloorId = '')}>
				{tr.aoListAllFloors} <span class="count">{tables.length}</span>
			</button>
			{#each sortedFloors as f}
				{@const n = tables.filter((t) => t.floorId === f._id).length}
				<button class="chip" class:active={activeFloorId === f._id} on:click={() => (activeFloorId = f._id)}>
					{f.name} <span class="count">{n}</span>
				</button>
			{/each}
		</div>
		{#if canManage}
			<button class="btn" on:click={() => (showCreate = !showCreate)}>{showCreate ? tr.aoListCancel : tr.aoListNewTable}</button>
		{/if}
	</div>

	<!-- ── Create form ────────────────────────────────────────────────────── -->
	{#if showCreate}
		<form class="create" on:submit|preventDefault={submitCreate}>
			<label>
				<span>{tr.aoListSelectFloor}</span>
			<select bind:value={createForm.floorId}>
				{#each sortedFloors as f}
					<option value={f._id}>{f.name}</option>
				{/each}
			</select>
			</label>
			<label>
				<span>{tr.aoFloorLabel}</span>
			<input bind:value={createForm.label} placeholder="3-4" />
			</label>
			<label>
				<span>{tr.aoFloorCapacity}</span>
			<input type="number" min="1" bind:value={createForm.capacity} />
			</label>
			<label>
				<span>{tr.aoFloorShape}</span>
			<select bind:value={createForm.shape}>
				{#each SHAPES as s}
					<option value={s}>{shapeLabel(s)}</option>
				{/each}
			</select>
			</label>
			<button class="btn" type="submit" disabled={busy || !createForm.label.trim()}>{tr.aoListNewTable}</button>
		</form>
	{/if}

	<!-- ── Table groups ──────────────────────────────────────────────────── -->
	{#each groups as g}
		<section class="group">
			<h2 class="group-name">{g.floor.name} <span class="muted">· {g.tables.length} {tr.aoSeatingTables}</span></h2>
			{#if g.tables.length === 0}
				<p class="muted small empty">{tr.aoListEmpty}</p>
			{:else}
				<div class="tbl-wrap">
					<table class="tbl">
						<thead>
							<tr>
								<th class="num">#</th>
								<th class="sortable" on:click={() => toggleSort('label')}>
									{tr.aoListColLabel}{sortKey === 'label' ? (sortAsc ? ' ↑' : ' ↓') : ''}
								</th>
								<th>{tr.aoListColFloor}</th>
								<th class="sortable" on:click={() => toggleSort('capacity')}>
									{tr.aoListColCapacity}{sortKey === 'capacity' ? (sortAsc ? ' ↑' : ' ↓') : ''}
								</th>
								<th class="sortable" on:click={() => toggleSort('shape')}>
									{tr.aoListColShape}{sortKey === 'shape' ? (sortAsc ? ' ↑' : ' ↓') : ''}
								</th>
								<th class="sortable" on:click={() => toggleSort('status')}>
									{tr.aoListColStatus}{sortKey === 'status' ? (sortAsc ? ' ↑' : ' ↓') : ''}
								</th>
								<th>{tr.aoListColQR}</th>
								<th>{tr.aoListColSession}</th>
								<th>{tr.aoListColActions}</th>
							</tr>
						</thead>
						<tbody>
							{#each g.tables as t, i (t._id)}
								<tr>
									<td class="num muted">{i + 1}</td>
									<td class="strong">{t.label}</td>
									<td>{g.floor.name}</td>
									<td>{t.capacity}</td>
									<td>{shapeLabel(t.shape)}</td>
									<td>
										{#if canStatus}
											<button class="badge-btn" on:click={() => cycleStatus(t)} title="Change status">
												<span class={statusBadge({ status: t.status })}>{statusLabel(t.status)}</span>
											</button>
										{:else}
											<span class={statusBadge({ status: t.status })}>{statusLabel(t.status)}</span>
										{/if}
									</td>
									<td class="qr-cell">
										{#if codeByTable.has(t._id)}
											<span class="qr-ok">{tr.aoListQRActive} {qrLabel(t._id)}</span>
										{:else}
											<span class="muted">{tr.aoSeatingNoQr}</span>
										{/if}
									</td>
									<td class="session-cell">
										{#if openSessionByTable.has(t._id)}
											<span class="session-dot" title={tr.aoListSessionOpen}></span>
										{:else}
											<span class="muted">—</span>
										{/if}
									</td>
									<td class="actions">
										{#if canManage}
											{#if codeByTable.has(t._id)}
												<button class="btn btn-sm" disabled={busy} on:click={() => act('QR rotated', () => rotate?.({ tableId: t._id }))}>{tr.aoSeatingRotate}</button>
												<button class="btn btn-sm btn-danger" disabled={busy} on:click={() => act('QR deactivated', () => deactivate?.({ qrCodeId: codeByTable.get(t._id)!._id }))}>{tr.aoSeatingDeactivate}</button>
											{:else}
												<button class="btn btn-sm" disabled={busy} on:click={() => act('QR generated', () => generateForTable?.({ tableId: t._id }))}>{tr.aoSeatingGenerateQr}</button>
											{/if}
											<button class="btn btn-sm btn-ghost" on:click={() => (editingId === t._id ? (editingId = '') : startEdit(t))}>{editingId === t._id ? tr.aoListCancel : tr.aoListEdit}</button>
											<button class="btn btn-sm btn-danger" disabled={busy} on:click={() => confirmDelete(t)}>{tr.aoFloorDelete}</button>
										{/if}
									</td>
								</tr>
								{#if editingId === t._id}
									<tr class="edit-row">
										<td colspan="9">
											<div class="edit-form">
												<label>
													<span>{tr.aoFloorLabel}</span>
												<input bind:value={editForm.label} />
												</label>
												<label>
													<span>{tr.aoFloorCapacity}</span>
												<input type="number" min="1" bind:value={editForm.capacity} />
												</label>
												<label>
													<span>{tr.aoFloorShape}</span>
												<select bind:value={editForm.shape}>
													{#each SHAPES as s}
														<option value={s}>{shapeLabel(s)}</option>
													{/each}
												</select>
												</label>
												<label>
													<span>{tr.aoListColStatus}</span>
												<select bind:value={editForm.status}>
													{#each STATUSES as s}
														<option value={s}>{statusLabel(s)}</option>
													{/each}
												</select>
												</label>
												<button class="btn btn-sm" disabled={busy || !editForm.label.trim()} on:click={() => saveEdit(t._id)}>{tr.aoListSave}</button>
											</div>
										</td>
									</tr>
								{/if}
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</section>
	{/each}
</div>

<style>
	.table-list { display: flex; flex-direction: column; gap: 1.5rem; }
	.toolbar { display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; justify-content: space-between; }
	.floor-filter { display: flex; flex-wrap: wrap; gap: 0.4rem; }
	.chip {
		display: inline-flex; align-items: center; gap: 0.35rem;
		padding: 0.35rem 0.7rem; border: 1px solid var(--border, #e5e5e5); border-radius: 999px;
		background: #fff; font-size: var(--text-sm, 0.875rem); color: var(--text-muted, #525252); cursor: pointer;
	}
	.chip.active { background: var(--text, #1a1a1a); color: #fff; border-color: var(--text, #1a1a1a); }
	.chip .count {
		font-size: var(--text-xs, 0.75rem); background: rgba(0,0,0,0.08); border-radius: 999px;
		padding: 0 0.4rem; min-width: 1.2rem; text-align: center;
	}
	.chip.active .count { background: rgba(255,255,255,0.25); }

	.create {
		display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: flex-end;
		padding: 1rem; border: 1px solid var(--border, #e5e5e5); border-radius: var(--radius-lg, 0.75rem);
		background: #fff;
	}
	.create label { display: flex; flex-direction: column; gap: 0.25rem; font-size: var(--text-sm); color: var(--text-muted, #525252); }
	.create input, .create select { padding: 0.35rem 0.5rem; border: 1px solid var(--border, #e5e5e5); border-radius: var(--radius-md, 0.5rem); }

	.group-name { font-size: var(--text-xl, 1.25rem); margin: 0 0 0.75rem; }
	.muted { color: var(--text-muted, #525252); }
	.small { font-size: var(--text-sm, 0.875rem); }
	.empty { padding: 1rem 0; }

	.tbl-wrap { overflow-x: auto; border: 1px solid var(--border, #e5e5e5); border-radius: var(--radius-lg, 0.75rem); background: #fff; }
	.tbl { width: 100%; border-collapse: collapse; font-size: var(--text-sm, 0.875rem); }
	.tbl th, .tbl td { padding: 0.5rem 0.75rem; text-align: left; border-bottom: 1px solid var(--border, #e5e5e5); white-space: nowrap; }
	.tbl th { font-weight: 600; color: var(--text-muted, #525252); background: var(--bg, #fafafa); }
	.tbl th.sortable { cursor: pointer; user-select: none; }
	.tbl th.sortable:hover { color: var(--text, #1a1a1a); }
	.tbl tbody tr:last-child td { border-bottom: none; }
	.tbl .num { width: 2rem; }
	.tbl .strong { font-weight: 600; }
	.tbl .actions { display: flex; flex-wrap: wrap; gap: 0.35rem; }
	.tbl .qr-cell { font-size: var(--text-xs, 0.75rem); }
	.qr-ok { color: var(--available, #16a34a); font-weight: 500; }

	.badge-btn { background: none; border: none; padding: 0; cursor: pointer; }
	.badge-btn:hover { opacity: 0.8; }

	.session-cell { text-align: center; }
	.session-dot {
		display: inline-block; width: 10px; height: 10px; border-radius: 999px;
		background: var(--available, #16a34a);
		box-shadow: 0 0 0 3px color-mix(in srgb, var(--available, #16a34a) 25%, transparent);
		animation: pulse-dot 2s ease-in-out infinite;
	}
	@keyframes pulse-dot { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }

	.edit-row td { background: var(--bg, #fafafa); padding: 0.75rem; }
	.edit-form { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: flex-end; }
	.edit-form label { display: flex; flex-direction: column; gap: 0.25rem; font-size: var(--text-sm); color: var(--text-muted, #525252); }
	.edit-form input, .edit-form select { padding: 0.35rem 0.5rem; border: 1px solid var(--border, #e5e5e5); border-radius: var(--radius-md, 0.5rem); }

	.btn { padding: 0.5rem 0.85rem; border: 1px solid var(--border, #e5e5e5); border-radius: var(--radius-md, 0.5rem); background: var(--text, #1a1a1a); color: #fff; font-size: var(--text-sm); font-weight: 500; cursor: pointer; }
	.btn:disabled { opacity: 0.5; cursor: not-allowed; }
	.btn-sm { padding: 0.3rem 0.55rem; font-size: var(--text-xs, 0.75rem); }
	.btn-ghost { background: #fff; color: var(--text, #1a1a1a); }
	.btn-danger { background: #fff; color: var(--unavailable, #dc2626); border-color: #fca5a5; }
</style>
