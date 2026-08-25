<script lang="ts">
	/** Shared reservations admin. Public reads, guarded writes, scoped tokens. */
	import { useQuery, useAdminMutation, type FunctionReturnType } from '@fulala/convex';
	import { api } from '$convex/_generated/api';
	import { t } from '../../i18n/store';

	const today = new Date().toISOString().split('T')[0];

	let selectedDate = $state(today);

	// The shared useQuery returns a Readable store and subscribes ONCE with the args
	// it's given. To reactively re-query when selectedDate changes, (re)subscribe in
	// an $effect keyed on selectedDate; cleanup tears the old subscription down.
	let reservations = $state<FunctionReturnType<typeof api.reservations.list> | undefined>(undefined);
	let stats = $state<FunctionReturnType<typeof api.reservations.getStats> | undefined>(undefined);
	$effect(() => {
		const u1 = useQuery(api.reservations.list, { date: selectedDate }).subscribe((v) => {
			reservations = v;
		});
		const u2 = useQuery(api.reservations.getStats, { date: selectedDate }).subscribe((v) => {
			stats = v;
		});
		return () => {
			u1();
			u2();
		};
	});
	const tables = useQuery(api.tables.listTables, {});

	const createMutation = useAdminMutation(api.reservations.create);
	const updateStatus = useAdminMutation(api.reservations.updateStatus);
	const assignTable = useAdminMutation(api.reservations.assignTable);

	let showCreateDialog = $state(false);
	let showDetailsDialog = $state(false);
	let selected = $state<NonNullable<FunctionReturnType<typeof api.reservations.list>>[number] | null>(null);

	let form = $state({
		guestName: '',
		phone: '',
		email: '',
		partySize: 2,
		date: today,
		timeSlot: '18:00',
		notes: '',
		specialRequests: '',
	});

	const timeSlots = [
		'11:00', '11:30', '12:00', '12:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
		'16:00', '16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30',
		'21:00', '21:30',
	];

	const statusLabel: Record<string, string> = {
		pending: $t.cmsStatusPending,
		confirmed: $t.cmsStatusConfirmed,
		seated: $t.cmsStatusSeated,
		completed: $t.cmsStatusCompleted,
		cancelled: $t.cmsStatusCancelled,
		no_show: $t.cmsStatusNoShow,
	};

	const tableOptions = $derived(
		($tables ?? []).map((tbl) => ({ value: tbl._id, label: `${tbl.label} (${tbl.capacity} seats)` }))
	);

	let createDialog = $state<HTMLDialogElement | null>(null);
	let detailsDialog = $state<HTMLDialogElement | null>(null);

	function openCreate() {
		form = {
			guestName: '',
			phone: '',
			email: '',
			partySize: 2,
			date: selectedDate,
			timeSlot: '18:00',
			notes: '',
			specialRequests: '',
		};
		showCreateDialog = true;
		createDialog?.showModal();
	}

	function openDetails(r: NonNullable<typeof selected>) {
		selected = r;
		showDetailsDialog = true;
		detailsDialog?.showModal();
	}

	async function handleCreate() {
		await createMutation({
			guestName: form.guestName,
			phone: form.phone,
			email: form.email || undefined,
			partySize: form.partySize,
			date: form.date,
			timeSlot: form.timeSlot,
			notes: form.notes || undefined,
			specialRequests: form.specialRequests || undefined,
		});
		showCreateDialog = false;
		createDialog?.close();
	}

	async function handleStatus(status: 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled' | 'no_show') {
		if (!selected) return;
		await updateStatus({ id: selected._id as never, status });
		showDetailsDialog = false;
		selected = null;
		detailsDialog?.close();
	}

	async function handleAssign(tableId: string) {
		if (!selected) return;
		await assignTable({ id: selected._id as never, tableId: tableId as never });
	}
</script>

<svelte:head>
	<title>{$t.cmsResTitle} · Fulala</title>
</svelte:head>

<header class="page-head">
	<div>
		<h2>{$t.cmsResTitle}</h2>
		<p class="sub">{$t.cmsResSubtitle}</p>
	</div>
	<div class="actions">
		<input class="date-input" type="date" bind:value={selectedDate} aria-label={$t.cmsDate} />
		<button type="button" class="btn primary" onclick={openCreate}>{$t.cmsResNew}</button>
	</div>
</header>

<!-- Stats -->
<div class="stats">
	<div class="stat"><span class="num">{stats?.total ?? 0}</span><span class="cap">{$t.cmsTotal}</span></div>
	<div class="stat"><span class="num accent">{stats?.confirmed ?? 0}</span><span class="cap">{$t.cmsStatusConfirmed}</span></div>
	<div class="stat"><span class="num">{stats?.seated ?? 0}</span><span class="cap">{$t.cmsStatusSeated}</span></div>
	<div class="stat"><span class="num">{stats?.totalGuests ?? 0}</span><span class="cap">{$t.cmsResExpectedGuests}</span></div>
</div>

<!-- List -->
<div class="list">
	{#if reservations === undefined}
		{#each Array(5) as _}
			<div class="skel-row"></div>
		{/each}
	{:else if reservations.length === 0}
		<div class="empty">
			<p>{$t.cmsResNoReservations} {selectedDate}</p>
			<button type="button" class="btn primary" onclick={openCreate}>{$t.cmsResCreate}</button>
		</div>
	{:else}
		{#each reservations as r (r._id)}
			<button type="button" class="row" onclick={() => openDetails(r)}>
				<div class="avatar">{r.partySize}</div>
				<div class="main">
					<div class="line">
						<span class="name">{r.guestName}</span>
						<span class="status" data-status={r.status}>{statusLabel[r.status] ?? r.status}</span>
					</div>
					<p class="subline">{r.timeSlot} · {r.phone}</p>
				</div>
				<div class="table-state">
					{#if r.tableId}
						<span class="ok">{$t.cmsTableAssigned}</span>
					{:else}
						<span class="warn">{$t.cmsNoTable}</span>
					{/if}
				</div>
			</button>
		{/each}
	{/if}
</div>

<!-- Create dialog -->
<dialog bind:this={createDialog} aria-labelledby="res-add-title" onclose={() => (showCreateDialog = false)}>
	<form method="dialog" onsubmit={handleCreate}>
		<h3 id="res-add-title">{$t.cmsResNewDialogTitle}</h3>

		<div class="grid2">
			<label class="field">
				<span>{$t.cmsGuestName}</span>
				<input bind:value={form.guestName} required />
			</label>
			<label class="field">
				<span>{$t.cmsPhone}</span>
				<input type="tel" bind:value={form.phone} required />
			</label>
		</div>

		<label class="field">
			<span>{$t.cmsEmailOptional}</span>
			<input type="email" bind:value={form.email} />
		</label>

		<div class="grid3">
			<label class="field">
				<span>{$t.cmsPartySize}</span>
				<input type="number" bind:value={form.partySize} min="1" max="20" required />
			</label>
			<label class="field">
				<span>{$t.cmsDate}</span>
				<input type="date" bind:value={form.date} required />
			</label>
			<label class="field">
				<span>{$t.cmsTime}</span>
				<select bind:value={form.timeSlot}>
					{#each timeSlots as slot}
						<option value={slot}>{slot}</option>
					{/each}
				</select>
			</label>
		</div>

		<label class="field">
			<span>{$t.cmsNotes}</span>
			<textarea bind:value={form.notes} rows="2"></textarea>
		</label>

		<menu>
			<button type="button" class="btn" onclick={() => createDialog?.close()}>{$t.cmsCancel}</button>
			<button type="submit" class="btn primary">{$t.cmsResCreate}</button>
		</menu>
	</form>
</dialog>

<!-- Details dialog -->
<dialog bind:this={detailsDialog} aria-labelledby="res-det-title" onclose={() => (showDetailsDialog = false)}>
	<form method="dialog">
		{#if selected}
			<h3 id="res-det-title">{selected.guestName}</h3>

			<div class="details">
				<span class="status" data-status={selected.status}>
					{statusLabel[selected.status] ?? selected.status}
				</span>
				<span class="dt">{selected.date} · {selected.timeSlot}</span>
			</div>

			<div class="cards">
				<div class="card">
					<span class="cap">{$t.cmsContact}</span>
					<p class="val">{selected.phone}</p>
					{#if selected.email}<p class="val sub">{selected.email}</p>{/if}
				</div>
				<div class="card">
					<span class="cap">{$t.cmsPartySize}</span>
					<p class="val big">{selected.partySize}</p>
				</div>
			</div>

			{#if selected.notes}
				<div class="notes">
					<span class="cap">{$t.cmsNotes}</span>
					<p>{selected.notes}</p>
				</div>
			{/if}

			{#if !selected.tableId && tableOptions.length > 0}
				<label class="field">
					<span>{$t.cmsAssignTable}</span>
					<select onchange={(e) => handleAssign((e.target as HTMLSelectElement).value)}>
						<option value="">{$t.cmsSelectTable}</option>
						{#each tableOptions as opt}
							<option value={opt.value}>{opt.label}</option>
						{/each}
					</select>
				</label>
			{/if}
		{/if}

		<menu>
			{#if selected && !['completed', 'cancelled', 'no_show'].includes(selected.status)}
				<button type="button" class="btn danger" onclick={() => handleStatus('cancelled')}>
					{$t.cmsCancelReservation}
				</button>
				<button type="button" class="btn" onclick={() => handleStatus('no_show')}>{$t.cmsNoShow}</button>
			{/if}
			<span class="spacer"></span>
			{#if selected?.status === 'pending'}
				<button type="submit" class="btn primary" onclick={() => handleStatus('confirmed')}>{$t.cmsConfirm}</button>
			{:else if selected?.status === 'confirmed'}
				<button type="submit" class="btn primary" onclick={() => handleStatus('seated')}>{$t.cmsMarkSeated}</button>
			{:else if selected?.status === 'seated'}
				<button type="submit" class="btn primary" onclick={() => handleStatus('completed')}>{$t.cmsComplete}</button>
			{/if}
		</menu>
	</form>
</dialog>

<style>
	.page-head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem;
		margin-bottom: 1.25rem;
	}

	h2 {
		margin: 0;
		font-size: 1.25rem;
	}

	.sub {
		margin: 0.2rem 0 0;
		font-size: 0.85rem;
		color: var(--muted, #666);
	}

	.actions {
		display: flex;
		gap: 0.5rem;
		align-items: center;
	}

	.date-input {
		font: inherit;
		font-size: 0.85rem;
		padding: 0.45rem 0.55rem;
		border: 1px solid var(--border, #d8d8d8);
		border-radius: 0.5rem;
		background: var(--surface, #fff);
		color: inherit;
	}

	.btn {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		font: inherit;
		font-size: 0.82rem;
		padding: 0.45rem 0.85rem;
		border: 1px solid var(--border, #d8d8d8);
		border-radius: 0.5rem;
		background: var(--surface, #fff);
		color: inherit;
		cursor: pointer;
	}

	.btn.primary {
		background: var(--accent, #2563eb);
		border-color: var(--accent, #2563eb);
		color: #fff;
	}

	.btn.danger {
		color: #b3261e;
		border-color: color-mix(in oklab, #b3261e 40%, transparent);
	}

	.stats {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-bottom: 1.25rem;
	}

	.stat {
		flex: 1;
		min-width: 6rem;
		padding: 0.85rem 1rem;
		border: 1px solid var(--border, #e5e5e5);
		border-radius: 0.6rem;
		background: var(--surface, #fff);
	}

	.num {
		display: block;
		font-size: 1.5rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.num.accent {
		color: var(--accent, #2563eb);
	}

	.cap {
		font-size: 0.72rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--muted, #666);
	}

	.list {
		display: grid;
		gap: 0.5rem;
	}

	.row {
		display: flex;
		align-items: center;
		gap: 0.85rem;
		width: 100%;
		text-align: left;
		padding: 0.75rem;
		border: 1px solid var(--border, #e5e5e5);
		border-radius: 0.6rem;
		background: var(--surface, #fff);
		cursor: pointer;
		font: inherit;
		color: inherit;
	}

	.row:hover {
		border-color: color-mix(in oklab, var(--accent, #2563eb) 50%, var(--border, #e5e5e5));
	}

	.avatar {
		display: grid;
		place-items: center;
		flex-shrink: 0;
		width: 2.6rem;
		height: 2.6rem;
		border-radius: 999px;
		background: color-mix(in oklab, var(--accent, #2563eb) 12%, transparent);
		color: var(--accent, #2563eb);
		font-weight: 700;
	}

	.main {
		flex: 1;
		min-width: 0;
	}

	.line {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.name {
		font-weight: 600;
	}

	.status {
		font-size: 0.68rem;
		font-weight: 600;
		letter-spacing: 0.03em;
		padding: 0.12rem 0.5rem;
		border-radius: 999px;
	}

	.status[data-status='pending'] {
		background: color-mix(in oklab, #b45309 18%, transparent);
		color: #b45309;
	}

	.status[data-status='confirmed'] {
		background: color-mix(in oklab, #2563eb 18%, transparent);
		color: #2563eb;
	}

	.status[data-status='seated'] {
		background: color-mix(in oklab, #15803d 18%, transparent);
		color: #15803d;
	}

	.status[data-status='completed'] {
		background: color-mix(in oklab, var(--muted, #666) 18%, transparent);
		color: var(--muted, #666);
	}

	.status[data-status='cancelled'],
	.status[data-status='no_show'] {
		background: color-mix(in oklab, #b3261e 18%, transparent);
		color: #b3261e;
	}

	.subline {
		margin: 0.15rem 0 0;
		font-size: 0.8rem;
		color: var(--muted, #666);
	}

	.table-state {
		flex-shrink: 0;
		font-size: 0.75rem;
	}

	.ok {
		color: #15803d;
	}

	.warn {
		color: #b45309;
	}

	.skel-row {
		height: 3.8rem;
		border-radius: 0.6rem;
		background: linear-gradient(
			90deg,
			color-mix(in oklab, var(--muted, #666) 8%, transparent) 25%,
			color-mix(in oklab, var(--muted, #666) 14%, transparent) 50%,
			color-mix(in oklab, var(--muted, #666) 8%, transparent) 75%
		);
		background-size: 200% 100%;
		animation: shimmer 1.4s infinite;
	}

	@keyframes shimmer {
		0% {
			background-position: 200% 0;
		}
		100% {
			background-position: -200% 0;
		}
	}

	.empty {
		text-align: center;
		padding: 3rem;
		color: var(--muted, #666);
	}

	.empty p {
		margin: 0 0 0.75rem;
	}

	dialog {
		border: 1px solid var(--border, #e5e5e5);
		border-radius: 0.7rem;
		padding: 1.1rem 1.25rem;
		max-width: 30rem;
		width: 100%;
	}

	dialog::backdrop {
		background: rgb(0 0 0 / 0.35);
	}

	dialog h3 {
		margin: 0 0 0.8rem;
		font-size: 1.05rem;
	}

	.grid2,
	.grid3 {
		display: grid;
		gap: 0.6rem;
		margin-bottom: 0;
	}

	.grid2 {
		grid-template-columns: 1fr 1fr;
	}

	.grid3 {
		grid-template-columns: 1fr 1fr 1fr;
	}

	.field {
		display: grid;
		gap: 0.3rem;
		margin-bottom: 0.8rem;
		font-size: 0.8rem;
		color: var(--muted, #666);
	}

	.field input,
	.field select,
	.field textarea {
		font: inherit;
		font-size: 0.88rem;
		padding: 0.45rem 0.55rem;
		border: 1px solid var(--border, #d8d8d8);
		border-radius: 0.4rem;
		background: var(--surface, #fff);
		color: inherit;
	}

	.field textarea {
		resize: vertical;
	}

	menu {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		list-style: none;
		margin: 0.5rem 0 0;
		padding: 0;
	}

	.spacer {
		flex: 1;
	}

	.details {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		margin-bottom: 0.8rem;
	}

	.dt {
		font-size: 0.82rem;
		color: var(--muted, #666);
	}

	.cards {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.6rem;
		margin-bottom: 0.8rem;
	}

	.card {
		padding: 0.7rem;
		border: 1px solid var(--border, #e5e5e5);
		border-radius: 0.5rem;
		background: color-mix(in oklab, var(--muted, #666) 4%, transparent);
	}

	.card .val {
		margin: 0.2rem 0 0;
		font-weight: 600;
	}

	.card .val.big {
		font-size: 1.5rem;
	}

	.card .val.sub {
		font-weight: 400;
		font-size: 0.8rem;
		color: var(--muted, #666);
	}

	.notes {
		padding: 0.6rem 0.7rem;
		margin-bottom: 0.8rem;
		border-radius: 0.5rem;
		background: color-mix(in oklab, #b45309 6%, transparent);
	}

	.notes .cap {
		font-size: 0.72rem;
	}

	.notes p {
		margin: 0.2rem 0 0;
		font-size: 0.85rem;
	}

	@media (max-width: 600px) {
		.grid2,
		.grid3 {
			grid-template-columns: 1fr;
		}
		.cards {
			grid-template-columns: 1fr;
		}
	}
</style>
