<script lang="ts">
	/**
	 * The command center: every open order of every type, one screen, one query.
	 *
	 * `orders:boardQuery` is the single source — the lanes and the day strip are
	 * both folds of the same result, so they cannot disagree. The clock ticks
	 * locally once a second and re-bands the rows through the very functions the
	 * server used (`bandRows` → `promisedAt`/`urgencyOf`), which is what makes a
	 * row rise to the top of its lane the moment it goes late.
	 */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { replaceState } from '$app/navigation';
	import { t } from '$lib/i18n/store';
	import { ORDER_TYPES, type OrderType } from '$lib/domain/orderType';
	import { useAdminQuery, useAdminMutation } from '$lib/convex';
	import { api } from '../../../../convex/_generated/api';
	import { bandRows, summariseDay, type BoardRow, type ServerRow } from '$lib/domain/board';
	import type { OrderStatus } from '$lib/domain/orderStateMachine';
	import type { PaymentStatus } from '$lib/domain/orderPayments';
	import type { Role, StaffAction } from '$lib/domain/staffActions';
	import Lane from './Lane.svelte';

	const boardQ = useAdminQuery(api.orders.boardQuery, {});
	const advance = useAdminMutation(api.kds.advance);
	const complete = useAdminMutation(api.kds.complete);
	const cancel = useAdminMutation(api.orders.cancelOrder);
	const markCashPaid = useAdminMutation(api.paymentState.markCashPaid);

	let now = $state(Date.now());
	onMount(() => {
		const id = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(id);
	});

	const board = $derived($boardQ);
	const LANES: readonly OrderStatus[] = ['submitted', 'preparing', 'ready', 'served'];
	/** The acting role comes from the server's own answer, not from localStorage. */
	const role = $derived((board?.role ?? 'kitchen') as Role);

	/**
	 * The optimistic layer. An action writes what it expects here, the row moves
	 * on the next frame, and the entry is dropped the moment the live query says
	 * the same thing — or the moment the server refuses, which puts the row back
	 * where it was and says why.
	 */
	type Override = { state?: OrderStatus; paymentStatus?: PaymentStatus };
	let pending = $state<Record<string, Override>>({});
	let busyId = $state<string | null>(null);
	let error = $state<string | null>(null);

	const served = $derived(
		(board?.orders ?? []).map((r) => ({ ...r, ...pending[r._id] }) satisfies ServerRow)
	);
	const rows = $derived(
		board
			? bandRows(served, now, board.leadMinutes).filter((r) => LANES.includes(r.state))
			: []
	);

	// Reconcile: an override that the server has caught up with, or that names a
	// row no longer on the board, has done its job and is dropped.
	$effect(() => {
		const server = board?.orders;
		if (!server) return;
		const live = new Map(server.map((r) => [r._id as string, r]));
		const next: Record<string, Override> = {};
		for (const [id, o] of Object.entries(pending)) {
			const row = live.get(id);
			if (!row) continue;
			const settled =
				(o.state === undefined || o.state === row.state) &&
				(o.paymentStatus === undefined || o.paymentStatus === row.paymentStatus);
			if (!settled) next[id] = o;
		}
		if (Object.keys(next).length !== Object.keys(pending).length) pending = next;
	});

	/**
	 * Filters live in the URL and nowhere else — a filtered board is a link a
	 * manager can send, and tomorrow's shift opens on the whole restaurant
	 * rather than on yesterday's narrowing.
	 */
	const isType = (v: string | null): v is OrderType =>
		ORDER_TYPES.includes(v as OrderType);
	let typeFilter = $state<OrderType | 'all'>(
		isType(page.url.searchParams.get('type')) ? (page.url.searchParams.get('type') as OrderType) : 'all'
	);

	function setTypeFilter(value: OrderType | 'all') {
		typeFilter = value;
		const url = new URL(page.url);
		if (value === 'all') url.searchParams.delete('type');
		else url.searchParams.set('type', value);
		replaceState(url, page.state);
	}

	const visible = $derived(
		typeFilter === 'all' ? rows : rows.filter((r) => r.orderType === typeFilter)
	);
	const excluded = $derived(rows.length - visible.length);

	/** The one destructive action confirms first, in a native dialog. */
	let dialog = $state<HTMLDialogElement | null>(null);
	let pendingCancel = $state<BoardRow | null>(null);
	let reason = $state('');

	function optimistically(id: string, override: Override) {
		pending = { ...pending, [id]: { ...pending[id], ...override } };
	}

	function rollback(id: string, message: string) {
		const { [id]: _dropped, ...rest } = pending;
		pending = rest;
		error = message;
	}

	async function run(id: string, override: Override, call: () => Promise<unknown>) {
		error = null;
		busyId = id;
		optimistically(id, override);
		try {
			await call();
		} catch (e) {
			rollback(id, e instanceof Error ? e.message : String(e));
		} finally {
			busyId = null;
		}
	}

	function onact(row: BoardRow, action: StaffAction) {
		const id = row._id;
		if (action.kind === 'advance')
			return run(id, { state: action.to! }, () =>
				advance({ orderId: id as never, to: action.to as 'preparing' | 'ready' | 'served' })
			);
		if (action.kind === 'complete')
			return run(id, { state: 'completed' }, () => complete({ orderId: id as never }));
		if (action.kind === 'cash')
			return run(id, { paymentStatus: 'paid' }, () => markCashPaid({ orderId: id as never }));
		pendingCancel = row;
		reason = '';
		dialog?.showModal();
	}

	async function confirmCancel(event: SubmitEvent) {
		event.preventDefault();
		const row = pendingCancel;
		if (!row || !reason.trim()) return;
		dialog?.close();
		pendingCancel = null;
		await run(row._id, { state: 'cancelled' }, () =>
			cancel({ orderId: row._id as never, reason: reason.trim() })
		);
	}

	/** The clock half of the strip, folded from the rows on screen this tick;
	 *  the money half is the server's, counted over the whole Prague day. */
	const clock = $derived(summariseDay(rows, [], now));

	const typeLabel = $derived({
		dine_in: $t.aoCcTypeDineIn,
		preorder: $t.aoCcTypePreorder,
		delivery: $t.aoCcTypeDelivery,
		retail: $t.aoCcTypeRetail,
	});

	const laneTitle = $derived({
		submitted: $t.aoBoardColNew,
		preparing: $t.aoBoardColPreparing,
		ready: $t.aoBoardColReady,
		served: $t.aoBoardColServed,
	} as Record<string, string>);
</script>

<section class="board" aria-label={$t.aoCcTitle}>
	<header class="strip">
		<h2>{$t.aoCcTitle}</h2>
		<dl>
			<div><dt>{$t.aoCcOpen}</dt><dd>{clock.open}</dd></div>
			<div class:alarm={clock.overdue > 0}><dt>{$t.aoCcOverdue}</dt><dd>{clock.overdue}</dd></div>
			<div><dt>{$t.aoCcDueHour}</dt><dd>{clock.dueWithinHour}</dd></div>
			<div><dt>{$t.aoCcSettled}</dt><dd>{board?.summary.settledToday ?? 0} Kč</dd></div>
			<div><dt>{$t.aoCcOutstanding}</dt><dd>{board?.summary.outstandingToday ?? 0} Kč</dd></div>
		</dl>
	</header>

	<div class="filters">
		<fieldset>
			<legend>{$t.aoCcFilterType}</legend>
			{#each ['all', ...ORDER_TYPES] as const as value (value)}
				<button
					type="button"
					aria-pressed={typeFilter === value}
					onclick={() => setTypeFilter(value)}
				>
					{value === 'all' ? $t.aoCcFilterAll : typeLabel[value]}
				</button>
			{/each}
		</fieldset>
		<p class="announce" role="status">
			{#if typeFilter !== 'all'}
				{$t.aoCcFilterActive}
				<strong>{typeLabel[typeFilter]}</strong>
				· {excluded}
				{$t.aoCcFilterHidden}
			{/if}
		</p>
	</div>

	{#if error}
		<p class="error" role="alert">{error}</p>
	{/if}

	{#if board === undefined}
		<p class="state">{$t.aoCcLoading}</p>
	{:else if rows.length === 0}
		<p class="state">{$t.aoCcEmpty}</p>
	{:else if visible.length === 0}
		<p class="state">{$t.aoCcFilterEmpty}</p>
	{:else}
		<div class="lanes">
			{#each LANES as lane (lane)}
				<Lane
					title={laneTitle[lane]}
					rows={visible.filter((r) => r.state === lane)}
					{now}
					emptyLabel={$t.aoCcLaneEmpty}
					{role}
					{busyId}
					{onact}
				/>
			{/each}
		</div>
	{/if}
</section>

<dialog bind:this={dialog} aria-labelledby="cc-cancel-title">
	<form method="dialog" onsubmit={confirmCancel}>
		<h3 id="cc-cancel-title">{$t.aoCcCancelTitle}</h3>
		<p>{$t.aoCcCancelBody}</p>
		<label>
			{$t.aoCcCancelReason}
			<input bind:value={reason} required />
		</label>
		<menu>
			<button type="button" onclick={() => dialog?.close()}>{$t.aoCcCancelBack}</button>
			<button type="submit" class="destructive" disabled={!reason.trim()}>
				{$t.aoCcActCancel}
			</button>
		</menu>
	</form>
</dialog>

<style>
	.board {
		display: grid;
		gap: 1rem;
		margin-bottom: 2rem;
	}

	.strip {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.75rem 1.5rem;
	}

	h2 {
		margin: 0;
		font-size: 1.15rem;
	}

	dl {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 1.5rem;
		margin: 0;
	}

	dl div {
		display: flex;
		flex-direction: column;
	}

	dt {
		font-size: 0.7rem;
		text-transform: uppercase;
		letter-spacing: 0.07em;
		color: var(--muted, #666);
	}

	dd {
		margin: 0;
		font-size: 1.2rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.alarm dd {
		color: #b3261e;
	}

	.lanes {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
		gap: 1rem;
		align-items: start;
	}

	.state {
		margin: 0;
		padding: 1.25rem;
		border: 1px dashed var(--border, #e5e5e5);
		border-radius: 0.6rem;
		color: var(--muted, #666);
	}

	.filters {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
	}

	fieldset {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem;
		border: 0;
		margin: 0;
		padding: 0;
	}

	legend {
		float: left;
		padding: 0 0.5rem 0 0;
		font-size: 0.7rem;
		text-transform: uppercase;
		letter-spacing: 0.07em;
		color: var(--muted, #666);
	}

	fieldset button {
		font: inherit;
		font-size: 0.78rem;
		padding: 0.25rem 0.6rem;
		border: 1px solid var(--border, #d8d8d8);
		border-radius: 999px;
		background: var(--surface, #fff);
		color: inherit;
		cursor: pointer;
		min-height: 1.9rem;
	}

	fieldset button[aria-pressed='true'] {
		border-color: currentColor;
		font-weight: 600;
	}

	/* A filter never hides silently: it says what it is and what it left out. */
	.announce {
		margin: 0;
		font-size: 0.8rem;
		color: var(--muted, #666);
	}

	/* A refusal is stated where the action was taken, never swallowed. */
	.error {
		margin: 0;
		padding: 0.6rem 0.85rem;
		border: 1px solid color-mix(in oklab, #b3261e 40%, transparent);
		border-radius: 0.5rem;
		background: color-mix(in oklab, #b3261e 6%, transparent);
		color: #b3261e;
		font-size: 0.85rem;
	}

	dialog {
		border: 1px solid var(--border, #e5e5e5);
		border-radius: 0.7rem;
		padding: 1.1rem 1.25rem;
		max-width: 26rem;
	}

	dialog::backdrop {
		background: rgb(0 0 0 / 0.35);
	}

	dialog h3 {
		margin: 0 0 0.4rem;
		font-size: 1rem;
	}

	dialog p {
		margin: 0 0 0.8rem;
		color: var(--muted, #666);
		font-size: 0.88rem;
	}

	dialog label {
		display: grid;
		gap: 0.3rem;
		font-size: 0.8rem;
		color: var(--muted, #666);
	}

	dialog input {
		font: inherit;
		padding: 0.45rem 0.55rem;
		border: 1px solid var(--border, #d8d8d8);
		border-radius: 0.4rem;
	}

	dialog menu {
		display: flex;
		justify-content: flex-end;
		gap: 0.5rem;
		list-style: none;
		margin: 1rem 0 0;
		padding: 0;
	}

	dialog button {
		font: inherit;
		font-size: 0.85rem;
		padding: 0.4rem 0.8rem;
		border: 1px solid var(--border, #d8d8d8);
		border-radius: 0.4rem;
		background: var(--surface, #fff);
		cursor: pointer;
	}

	dialog button.destructive {
		color: #b3261e;
		border-color: color-mix(in oklab, #b3261e 40%, transparent);
	}

	dialog button:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
</style>
